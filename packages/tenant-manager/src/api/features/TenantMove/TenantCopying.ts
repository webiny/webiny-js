import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantMovePreparation } from "@webiny/api-core/features/tenancy/TenantMovePreparation/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { CMS_ENTRIES } from "@webiny/api-headless-cms/domain/tenantCopy/cmsDataKinds.js";
import { ModelNotFoundError } from "@webiny/api-headless-cms/domain/contentModel/errors.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { TenantMovePartFailedError } from "~/api/domain/errors.js";
import { TenantNotFoundError } from "~/api/domain/errors.js";
import { TenantMovePlace } from "~/api/domain/TenantMovePlace.js";
import { TenantCopying as Abstraction } from "./abstractions.js";
import type { OngoingMove } from "./OngoingMove.js";

type ShouldPause = () => boolean;

class TenantCopyingImpl implements Abstraction.Interface {
    public constructor(
        private readonly copier: TenantCopier.Interface,
        private readonly preparations: TenantMovePreparation.Interface[],
        private readonly getTenantById: GetTenantByIdUseCase.Interface,
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly identityContext: IdentityContext.Interface
    ) {}

    public async run(move: OngoingMove, shouldPause: ShouldPause): Abstraction.Return {
        try {
            return await this.copy(move, shouldPause);
        } catch (error) {
            return Result.fail(TenantMovePartFailedError.from(error as Error));
        }
    }

    private async copy(move: OngoingMove, shouldPause: ShouldPause): Abstraction.Return {
        const { id: copyId, tenantId, source, target } = move.current;
        const found = await this.getTenantById.execute(tenantId);
        if (found.isFail()) {
            return Result.fail(new TenantNotFoundError(tenantId));
        }
        const tenant = found.value;
        if (move.current.place.isPreparing()) {
            const prepared = await this.prepare(move, tenant, shouldPause);
            if (prepared.isFail() || prepared.value === "paused") {
                return prepared;
            }
        }

        const copied = await this.copier.copy({
            tenant,
            source,
            target,
            copyId,
            from: move.current.place.checkpoint,
            beforeChange: () => move.assertCurrent(),
            afterBatch: async checkpoint => {
                await this.savePlace(move, TenantMovePlace.copying(checkpoint));
                return shouldPause() ? "stop" : "continue";
            }
        });
        if (copied.isFail()) {
            return Result.fail(TenantMovePartFailedError.fromResult(copied.error));
        }
        const { report } = copied.value;
        if (!report) {
            return Result.ok("paused");
        }
        const { unrecognised } = report;
        const missingModels = await this.findMissingModels(source, tenant, report);
        if (missingModels.isFail()) {
            return Result.fail(TenantMovePartFailedError.from(missingModels.error));
        }
        await move.save(move => {
            return move.completeCopy({ unrecognised, missingModels: missingModels.value });
        });
        return Result.ok("ready");
    }

    private async prepare(
        move: OngoingMove,
        tenant: Tenant,
        shouldPause: ShouldPause
    ): Abstraction.Return {
        const resumed = move.current.place.resumeFrom(this.preparations.map(({ id }) => id));
        let { after } = resumed;
        for (const preparation of this.preparations.slice(resumed.index)) {
            do {
                await move.assertCurrent();
                const part = await preparation.prepare({ tenant, after });
                if (part.isFail()) {
                    return Result.fail(TenantMovePartFailedError.from(part.error));
                }
                after = part.value.next;
                if (after !== null) {
                    await this.savePlace(move, TenantMovePlace.preparing(preparation.id, after));
                    if (shouldPause()) {
                        return Result.ok("paused");
                    }
                }
            } while (after !== null);
        }
        await this.savePlace(move, TenantMovePlace.copying());
        return Result.ok(shouldPause() ? "paused" : "ready");
    }

    /* Whoever started the move was checked in root, and may have no permissions in the tenant. */
    private async findMissingModels(
        storage: string,
        tenant: Tenant,
        report: TenantCopier.Report
    ): Promise<Result<string[], GetModelUseCase.Error>> {
        const modelIds = Object.keys(report.counts[CMS_ENTRIES.id] ?? {});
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
                            return Result.fail(model.error);
                        }
                        missing.push(modelId);
                    }
                    return Result.ok(missing);
                },
                { storage, allowDisabled: true }
            );
        });
    }

    private savePlace(move: OngoingMove, place: TenantMovePlace): Promise<void> {
        return move.save(move => move.moveTo(place, new Date()));
    }
}

export const TenantCopying = Abstraction.createImplementation({
    implementation: TenantCopyingImpl,
    dependencies: [
        TenantCopier,
        [TenantMovePreparation, { multiple: true }],
        GetTenantByIdUseCase,
        TenantScopes,
        IdentityContext
    ]
});
