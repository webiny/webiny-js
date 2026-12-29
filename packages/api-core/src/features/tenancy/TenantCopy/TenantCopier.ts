import { PipelineCheckpointNotUsableError } from "@webiny/data-pipeline";
import { PipelineRunnerFactory } from "@webiny/data-pipeline";
import { Result } from "@webiny/feature/api";
import { TenantCopier as CopierAbstraction } from "./abstractions.js";
import { TenantCopyGuard } from "./abstractions.js";
import { CopyScope } from "./CopyScope.js";
import { CopySource } from "./CopySource.js";
import { CopyTarget } from "./CopyTarget.js";
import { TenantCopyAccessNotRefreshedError } from "./errors.js";
import { TenantCopyCheckpointNotUsableError } from "./errors.js";
import { TenantCopyConflictsError } from "./errors.js";
import { TenantCopyDiffersError } from "./errors.js";
import { TenantCopyFailedError } from "./errors.js";
import { TenantCopyNotCurrentError } from "./errors.js";
import { TenantCopyTargetInUseError } from "./errors.js";
import { TenantCopyTenantNotFoundError } from "./errors.js";
import { MoveKinds } from "./MoveKinds.js";
import { TenantCopyRun } from "./TenantCopyRun.js";
import { TenantDataPageSize } from "~/domain/tenancy/TenantDataPageSize.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";

const START: CopierAbstraction.Checkpoint = {
    stage: "check",
    place: null,
    stats: { transferred: {}, blackholed: {}, unmatched: {} },
    totals: []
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
                error instanceof TenantCopyAccessNotRefreshedError ||
                error instanceof TenantCopyNotCurrentError ||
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
        const sourceScope = new CopyScope(this.tenantScopes, tenant, params.source);
        const source = new CopySource(sourceScope);
        const target = new CopyTarget({
            scope: new CopyScope(this.tenantScopes, tenant, params.target),
            phase: "beforeSwitch",
            copyId: params.copyId,
            guard: this.guard,
            beforeChange: params.beforeChange
        });

        const kinds = await new MoveKinds(source, target).list(params.source);
        if (kinds.isFail()) {
            return Result.fail(kinds.error);
        }
        await target.assertAllowed();

        const copyRun = new TenantCopyRun({
            source,
            target,
            kinds: kinds.value,
            pageSize: TenantDataPageSize.from(params),
            runner: this.runners.create(),
            afterBatch
        });
        return Result.ok(await copyRun.execute(from));
    }
}

export const TenantCopier = CopierAbstraction.createImplementation({
    implementation: TenantCopierImpl,
    dependencies: [TenantScopes, TenantCopyGuard, PipelineRunnerFactory]
});
