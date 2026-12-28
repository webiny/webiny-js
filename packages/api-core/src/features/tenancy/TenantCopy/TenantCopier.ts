import { PipelineCheckpointNotUsableError } from "@webiny/data-pipeline";
import { PipelineRunnerFactory } from "@webiny/data-pipeline";
import { Result } from "@webiny/feature/api";
import { TenantCopier as CopierAbstraction } from "./abstractions.js";
import { TenantCopyGuard } from "./abstractions.js";
import { CopyScope } from "./CopyScope.js";
import { CopySource } from "./CopySource.js";
import { CopyTarget } from "./CopyTarget.js";
import { TenantCopyCheckpointNotUsableError } from "./errors.js";
import { TenantCopyConflictsError } from "./errors.js";
import { TenantCopyDiffersError } from "./errors.js";
import { TenantCopyFailedError } from "./errors.js";
import { TenantCopySourceNotSupportedError } from "./errors.js";
import { TenantCopyTargetInUseError } from "./errors.js";
import { TenantCopyTargetNotSupportedError } from "./errors.js";
import { TenantCopyTenantNotFoundError } from "./errors.js";
import { TenantCopyRun } from "./TenantCopyRun.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";

const DEFAULT_BATCH_SIZE = 50;
/*
 * An entry is one record with all its revisions, so the count alone doesn't limit a batch. A page and
 * a batch are in memory a few times over, in a process that can have as little as 1 GB.
 */
const DEFAULT_MAX_BATCH_BYTES = 10 * 1024 * 1024;

const START: CopierAbstraction.Checkpoint = {
    stage: "check",
    place: null,
    stats: { transferred: {}, blackholed: {}, unmatched: {} }
};

class TenantCopierImpl implements CopierAbstraction.Interface {
    public constructor(
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly guard: TenantCopyGuard.Interface,
        private readonly runners: PipelineRunnerFactory.Interface
    ) {}

    public async copy(params: CopierAbstraction.Params): CopierAbstraction.Return {
        try {
            return await this.run(params);
        } catch (error) {
            // Thrown to end the run where it is.
            if (
                error instanceof TenantCopyTargetInUseError ||
                error instanceof TenantCopyTenantNotFoundError ||
                error instanceof TenantCopyConflictsError ||
                error instanceof TenantCopyDiffersError ||
                error instanceof TenantCopyCheckpointNotUsableError
            ) {
                return Result.fail(error);
            }
            if (error instanceof PipelineCheckpointNotUsableError) {
                const { mergeGroupId } = error.data;
                return Result.fail(new TenantCopyCheckpointNotUsableError(mergeGroupId));
            }
            return Result.fail(new TenantCopyFailedError(error as Error));
        }
    }

    private async run(params: CopierAbstraction.Params): CopierAbstraction.Return {
        const { tenant, from = START, afterBatch } = params;
        const { batchSize = DEFAULT_BATCH_SIZE, maxBatchBytes = DEFAULT_MAX_BATCH_BYTES } = params;
        const sourceScope = new CopyScope(this.tenantScopes, tenant, params.source);
        const targetScope = new CopyScope(this.tenantScopes, tenant, params.target);
        const source = new CopySource(sourceScope);
        const target = new CopyTarget(targetScope, this.guard, params.beforeChange);

        const kinds = await this.getKindsToCopy(params, source, target);
        if (kinds.isFail()) {
            return Result.fail(kinds.error);
        }
        await target.assertNotInUse();

        const copyRun = new TenantCopyRun({
            source,
            target,
            kinds: kinds.value,
            pageSize: { limit: batchSize, maxBytes: maxBatchBytes },
            runner: this.runners.create(),
            afterBatch
        });
        return Result.ok(await copyRun.execute(from));
    }

    private async getKindsToCopy(
        params: CopierAbstraction.Params,
        source: CopySource,
        target: CopyTarget
    ): Promise<Result<TenantDataKind[], CopierAbstraction.Error>> {
        const readable = await source.getKinds();
        const writable = await target.getKinds();

        const notWritable = readable.missingFrom(writable);
        if (writable.isEmpty() || !notWritable.isEmpty()) {
            return Result.fail(new TenantCopyTargetNotSupportedError(params.target, notWritable));
        }
        const notReadable = writable.missingFrom(readable).withoutOptional();
        if (!notReadable.isEmpty()) {
            return Result.fail(new TenantCopySourceNotSupportedError(params.source, notReadable));
        }
        return Result.ok(readable.inCopyOrder());
    }
}

export const TenantCopier = CopierAbstraction.createImplementation({
    implementation: TenantCopierImpl,
    dependencies: [TenantScopes, TenantCopyGuard, PipelineRunnerFactory]
});
