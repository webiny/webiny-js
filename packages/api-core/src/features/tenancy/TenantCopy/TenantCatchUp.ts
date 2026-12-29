import { Result } from "@webiny/feature/api";
import { TenantCatchUp as Abstraction } from "./abstractions.js";
import { TenantCopyGuard } from "./abstractions.js";
import { CatchUpRound } from "./CatchUpRound.js";
import { CopyScope } from "./CopyScope.js";
import { CopySource } from "./CopySource.js";
import { CopyTarget } from "./CopyTarget.js";
import { TenantCatchUpTargetNotInUseError } from "./errors.js";
import { TenantCopyCheckpointNotUsableError } from "./errors.js";
import { TenantCopyFailedError } from "./errors.js";
import { TenantCopyNotCurrentError } from "./errors.js";
import { TenantCopyTenantNotFoundError } from "./errors.js";
import { MoveKinds } from "./MoveKinds.js";
import { CatchUpConflict } from "~/domain/tenancy/CatchUpConflict.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataPageSize } from "~/domain/tenancy/TenantDataPageSize.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";

/* A report is for a person. The new storage has all of them. */
const MAX_REPORTED_CONFLICTS = 100;

class TenantCatchUpImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly guard: TenantCopyGuard.Interface
    ) {}

    public async runRound(params: Abstraction.Params): Abstraction.Return {
        try {
            return await this.run(params);
        } catch (error) {
            return Result.fail(this.toKnownError(error as Error));
        }
    }

    public async finish(
        params: Abstraction.FinishParams
    ): Promise<Result<void, Abstraction.Error>> {
        try {
            const target = this.createTarget(params);
            for (;;) {
                const { hasMore } = await target.close();
                if (!hasMore) {
                    return Result.ok();
                }
            }
        } catch (error) {
            return Result.fail(this.toKnownError(error as Error));
        }
    }

    private async run(params: Abstraction.Params): Abstraction.Return {
        const { tenant, from, afterBatch } = params;
        const source = new CopySource(new CopyScope(this.tenantScopes, tenant, params.source));
        const target = this.createTarget(params);

        const kinds = await new MoveKinds(source, target).list(params.source);
        if (kinds.isFail()) {
            return Result.fail(kinds.error);
        }

        const start = from ?? {
            round: await target.startRound(),
            phase: "changes" as const,
            place: null
        };
        const round = new CatchUpRound({
            source,
            target,
            kinds: kinds.value,
            pageSize: TenantDataPageSize.from(params),
            afterBatch
        });
        const checkpoint = await round.run(start);
        if (checkpoint) {
            return Result.ok({ checkpoint, report: null });
        }
        const report = await this.createReport(target, kinds.value, start.round);
        return Result.ok({ checkpoint: null, report });
    }

    private createTarget(
        params: Abstraction.FinishParams & Pick<Abstraction.Params, "beforeChange">
    ): CopyTarget {
        return new CopyTarget({
            scope: new CopyScope(this.tenantScopes, params.tenant, params.target),
            phase: "afterSwitch",
            copyId: params.copyId,
            guard: this.guard,
            beforeChange: params.beforeChange
        });
    }

    private async createReport(
        target: CopyTarget,
        kinds: TenantDataKind[],
        round: number
    ): Promise<Abstraction.Report> {
        const summary = await target.summarise(round, MAX_REPORTED_CONFLICTS);
        const known = CatchUpConflict.fromSummary(summary.conflicts, kinds);
        const first = known.map(conflict => conflict.toData());
        const conflicts = { count: summary.conflictCount, first };
        return { round, changes: summary.changes, conflicts };
    }

    private toKnownError(error: Error): Abstraction.Error {
        if (
            error instanceof TenantCatchUpTargetNotInUseError ||
            error instanceof TenantCopyTenantNotFoundError ||
            error instanceof TenantCopyNotCurrentError ||
            error instanceof TenantCopyCheckpointNotUsableError
        ) {
            return error;
        }
        return new TenantCopyFailedError(error);
    }
}

export const TenantCatchUp = Abstraction.createImplementation({
    implementation: TenantCatchUpImpl,
    dependencies: [TenantScopes, TenantCopyGuard]
});
