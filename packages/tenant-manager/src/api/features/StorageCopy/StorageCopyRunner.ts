import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantCopyFailedError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantMovePreparation } from "@webiny/api-core/features/tenancy/TenantMovePreparation/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { CMS_ENTRIES } from "@webiny/api-headless-cms/domain/tenantCopy/cmsDataKinds.js";
import { ModelNotFoundError } from "@webiny/api-headless-cms/domain/contentModel/errors.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { StorageCopyFailedError } from "~/api/domain/errors.js";
import { StorageCopySupersededError } from "~/api/domain/errors.js";
import { TenantNotFoundError } from "~/api/domain/errors.js";
import type { StorageCopy } from "~/api/domain/StorageCopy.js";
import type { StorageCopyReport } from "~/shared/StorageCopyRecord.js";
import { StorageCopyPlace } from "~/api/domain/StorageCopyPlace.js";
import { StorageCopiesRepository } from "./abstractions.js";
import { StorageCopyRunner as Abstraction } from "./abstractions.js";

type ShouldPause = Abstraction.Params["shouldPause"];

class StorageCopyRunnerImpl implements Abstraction.Interface {
    public constructor(
        private readonly copies: StorageCopiesRepository.Interface,
        private readonly copier: TenantCopier.Interface,
        private readonly preparations: TenantMovePreparation.Interface[],
        private readonly getTenantById: GetTenantByIdUseCase.Interface,
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly identityContext: IdentityContext.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async run({ copy, shouldPause }: Abstraction.Params): Abstraction.Return {
        try {
            await this.assertStillRunning(copy);
            const report = await this.runFromPlace(copy, shouldPause);
            if (!report) {
                return Result.ok("paused");
            }
            await this.finish(copy.complete(report));
            return Result.ok("finished");
        } catch (error) {
            if (error instanceof StorageCopySupersededError) {
                this.logger.info(
                    { tenant: copy.tenantId, copy: copy.id },
                    "Stopped a copy of a tenant that is no longer the latest one."
                );
                return Result.ok("finished");
            }
            return this.fail(copy, error as Error);
        }
    }

    /* Answers with the report once everything is copied and verified, or `null` when it paused. */
    private async runFromPlace(
        copy: StorageCopy,
        shouldPause: ShouldPause
    ): Promise<StorageCopyReport | null> {
        const tenant = await this.getTenant(copy.tenantId);
        const saved = await this.copies.getPlace(copy);
        if (saved.isFail()) {
            throw saved.error;
        }

        const place = saved.value.isPreparing()
            ? await this.prepare(copy, tenant, saved.value, shouldPause)
            : saved.value;
        if (!place) {
            return null;
        }

        const copied = await this.copier.copy({
            tenant,
            source: copy.source,
            target: copy.target,
            copyId: copy.id,
            from: place.checkpoint,
            beforeChange: () => this.assertStillRunning(copy),
            afterBatch: async checkpoint => {
                await this.savePlace(copy, StorageCopyPlace.copying(checkpoint));
                return shouldPause() ? "stop" : "continue";
            }
        });
        if (copied.isFail()) {
            const { error } = copied;
            throw error instanceof TenantCopyFailedError ? error.data.error : error;
        }
        const { report } = copied.value;
        if (!report) {
            return null;
        }
        return {
            unrecognised: report.unrecognised,
            missingModels: await this.findMissingModels(copy, tenant, report)
        };
    }

    /* Answers with the place to copy from, or `null` when it paused. */
    private async prepare(
        copy: StorageCopy,
        tenant: Tenant,
        place: StorageCopyPlace,
        shouldPause: ShouldPause
    ): Promise<StorageCopyPlace | null> {
        const resumed = place.resumeFrom(this.preparations.map(({ id }) => id));
        let { after } = resumed;
        for (const preparation of this.preparations.slice(resumed.index)) {
            do {
                const part = await preparation.prepare({ tenant, after });
                if (part.isFail()) {
                    throw part.error;
                }
                after = part.value.next;
                if (after !== null) {
                    await this.savePlace(copy, StorageCopyPlace.preparing(preparation.id, after));
                    if (shouldPause()) {
                        return null;
                    }
                }
            } while (after !== null);
        }
        const prepared = StorageCopyPlace.copying();
        await this.savePlace(copy, prepared);
        return shouldPause() ? null : prepared;
    }

    /* Whoever started the copy was checked in root, and may have no permissions in the tenant. */
    private async findMissingModels(
        copy: StorageCopy,
        tenant: Tenant,
        report: TenantCopier.Report
    ): Promise<string[]> {
        const modelIds = Object.keys(report.counts[CMS_ENTRIES.id] ?? {});
        const { source: storage } = copy;
        return this.identityContext.withoutAuthorization(() => {
            return this.tenantScopes.withTenant(
                tenant,
                async scope => {
                    const getModel = scope.resolve(GetModelUseCase);
                    const missing: string[] = [];
                    for (const modelId of modelIds) {
                        const model = await getModel.execute(modelId);
                        if (model.isOk()) {
                            continue;
                        }
                        if (!(model.error instanceof ModelNotFoundError)) {
                            throw model.error;
                        }
                        missing.push(modelId);
                    }
                    return missing;
                },
                { storage, allowDisabled: true }
            );
        });
    }

    private async getTenant(tenantId: string): Promise<Tenant> {
        const tenant = await this.getTenantById.execute(tenantId);
        if (tenant.isFail()) {
            throw new TenantNotFoundError(tenantId);
        }
        return tenant.value;
    }

    private async assertStillRunning(copy: StorageCopy): Promise<void> {
        const running = await this.copies.isStillRunning(copy);
        if (running.isFail()) {
            throw running.error;
        }
        if (!running.value) {
            throw new StorageCopySupersededError(copy.id);
        }
    }

    private async savePlace(copy: StorageCopy, place: StorageCopyPlace): Promise<void> {
        const saved = await this.copies.savePlace(copy, place);
        if (saved.isFail()) {
            throw saved.error;
        }
    }

    private async finish(copy: StorageCopy): Promise<void> {
        const finished = await this.copies.finish(copy);
        if (finished.isFail()) {
            throw finished.error;
        }
        if (!finished.value) {
            throw new StorageCopySupersededError(copy.id);
        }
    }

    private async fail(copy: StorageCopy, error: Error): Abstraction.Return {
        const details = { error, tenant: copy.tenantId, copy: copy.id };
        this.logger.error(details, "Could not copy a tenant to another storage.");
        const saved = await this.copies.finish(copy.fail(error));
        if (saved.isFail()) {
            // It shows as stopped once it has saved nothing for a while.
            this.logger.error(
                { ...details, error: saved.error },
                "Could not save that the copy of a tenant failed."
            );
        }
        return Result.fail(new StorageCopyFailedError(error));
    }
}

export const StorageCopyRunner = Abstraction.createImplementation({
    implementation: StorageCopyRunnerImpl,
    dependencies: [
        StorageCopiesRepository,
        TenantCopier,
        [TenantMovePreparation, { multiple: true }],
        GetTenantByIdUseCase,
        TenantScopes,
        IdentityContext,
        Logger
    ]
});
