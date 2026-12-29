import { Result } from "@webiny/feature/api";
import { CatchUpProgress } from "~/domain/tenancy/CatchUpProgress.js";
import { TenantCatchUp } from "~/features/tenancy/TenantCopy/abstractions.js";
import { TenantCopyGuard } from "~/features/tenancy/TenantCopy/abstractions.js";
import { TenantCopyCheckpointNotUsableError } from "~/features/tenancy/TenantCopy/errors.js";
import { TenantCopyNotCurrentError } from "~/features/tenancy/TenantCopy/errors.js";
import { CatchUpProgressRepository } from "./abstractions.js";
import { TenantCatchUpRounds as Abstraction } from "./abstractions.js";
import { TenantStorageRuns } from "./abstractions.js";

type AsyncResult<T> = Promise<Result<T, Abstraction.Error>>;

class TenantCatchUpRoundsImpl implements Abstraction.Interface {
    public constructor(
        private readonly repository: CatchUpProgressRepository.Interface,
        private readonly catchUp: TenantCatchUp.Interface,
        private readonly guard: TenantCopyGuard.Interface,
        private readonly storageRuns: TenantStorageRuns.Interface[]
    ) {}

    public begin({ tenantId, ...move }: Abstraction.BeginParams) {
        return this.repository.begin(tenantId, CatchUpProgress.begin(move));
    }

    public async run(params: Abstraction.RunParams): Abstraction.Return {
        const { tenant, copyId } = params;
        const found = await this.repository.get(tenant.id);
        if (found.isFail()) {
            return Result.fail(found.error);
        }
        const progress = found.value;
        if (!progress) {
            // An earlier call finished, and whoever made it couldn't save that.
            return Result.ok({ status: "finished", report: null });
        }
        if (progress.copyId !== copyId) {
            return Result.fail(new TenantCopyNotCurrentError(tenant.id, copyId));
        }
        if (progress.isDone) {
            return this.finish(params, progress, null);
        }
        if (progress.hasRunningRound()) {
            return this.runRound(params, progress);
        }

        const seconds = progress.getSecondsToNextRound(new Date());
        if (seconds > 0) {
            return Result.ok({ status: "waiting", seconds, report: null });
        }
        const started = await this.startRound(tenant.id, progress);
        return started.isFail() ? Result.fail(started.error) : this.runRound(params, started.value);
    }

    private async startRound(
        tenantId: string,
        progress: CatchUpProgress
    ): AsyncResult<CatchUpProgress> {
        // The time since the switch counts from the first round, so the tenant must be switched.
        const switched = await this.guard.assertInUse(tenantId, progress.target);
        if (switched.isFail()) {
            return Result.fail(switched.error);
        }
        const now = new Date();
        const isOldStorageFree = await this.isOldStorageFree(tenantId, progress, now);
        if (isOldStorageFree.isFail()) {
            return Result.fail(isOldStorageFree.error);
        }
        // Saved before the round reads anything: what is written from now on, it can miss.
        const started = progress.startRound(now, isOldStorageFree.value);
        const saved = await this.repository.save(started);
        return saved.isFail() ? Result.fail(saved.error) : Result.ok(started);
    }

    private async isOldStorageFree(
        tenantId: string,
        progress: CatchUpProgress,
        now: Date
    ): AsyncResult<boolean> {
        if (!progress.haveOldRunsEnded(now)) {
            return Result.ok(false);
        }
        for (const runs of this.storageRuns) {
            const active = await runs.hasActive(tenantId, progress.source);
            if (active.isFail()) {
                return Result.fail(active.error);
            }
            if (active.value) {
                return Result.ok(false);
            }
        }
        return Result.ok(true);
    }

    private async runRound(
        params: Abstraction.RunParams,
        started: CatchUpProgress
    ): Abstraction.Return {
        const { tenant, copyId, batchSize, beforeChange, afterBatch } = params;
        const { source, target } = started;
        let progress = started;
        const ran = await this.catchUp.runRound({
            tenant,
            copyId,
            source,
            target,
            batchSize,
            beforeChange,
            from: progress.checkpoint,
            afterBatch: async checkpoint => {
                progress = progress.moveTo(checkpoint);
                const saved = await this.repository.save(progress);
                if (saved.isFail()) {
                    throw saved.error;
                }
                return (await afterBatch?.()) ?? "continue";
            }
        });
        if (ran.isFail()) {
            return this.recover(progress, ran.error);
        }
        const { report: ranReport } = ran.value;
        if (!ranReport) {
            return Result.ok({ status: "paused" });
        }

        const now = new Date();
        const finished = progress.finishRound(now, ranReport.changes);
        const report = { ...ranReport, ...finished.lastRound! };
        const saved = await this.repository.save(finished);
        if (saved.isFail()) {
            return Result.fail(saved.error);
        }
        if (finished.isDone) {
            return this.finish(params, finished, report);
        }
        const seconds = finished.getSecondsToNextRound(now);
        return Result.ok({ status: "waiting", seconds, report });
    }

    /* A round that can't go on, for example after a deploy, is replaced by a new one. */
    private async recover(
        progress: CatchUpProgress,
        error: TenantCatchUp.Error
    ): Abstraction.Return {
        if (!(error instanceof TenantCopyCheckpointNotUsableError)) {
            return Result.fail(error);
        }
        const saved = await this.repository.save(progress.abandonRound());
        return saved.isFail() ? Result.fail(saved.error) : Result.ok({ status: "paused" });
    }

    private async finish(
        { tenant, copyId }: Abstraction.RunParams,
        progress: CatchUpProgress,
        report: Abstraction.RoundReport | null
    ): Abstraction.Return {
        const finished = await this.catchUp.finish({ tenant, target: progress.target, copyId });
        if (finished.isFail()) {
            return Result.fail(finished.error);
        }
        const forgotten = await this.repository.forget(tenant.id, progress);
        if (forgotten.isFail()) {
            return Result.fail(forgotten.error);
        }
        return Result.ok({ status: "finished", report });
    }
}

export const TenantCatchUpRounds = Abstraction.createImplementation({
    implementation: TenantCatchUpRoundsImpl,
    dependencies: [
        CatchUpProgressRepository,
        TenantCatchUp,
        TenantCopyGuard,
        [TenantStorageRuns, { multiple: true }]
    ]
});
