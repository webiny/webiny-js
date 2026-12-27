import type { PipelineRunner } from "@webiny/data-pipeline";
import type { TenantCopier } from "./abstractions.js";
import { CheckStage } from "./CheckStage.js";
import { ClearTarget } from "./ClearTarget.js";
import type { CopySource } from "./CopySource.js";
import { CopyStep } from "./CopyStep.js";
import type { CopyTarget } from "./CopyTarget.js";
import { ReportStage } from "./ReportStage.js";
import { VerifyStage } from "./VerifyStage.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataPageSize } from "~/domain/tenancy/TenantDataPage.js";
import { UnrecognisedRecords } from "~/domain/tenancy/UnrecognisedRecords.js";

interface TenantCopyRunParams {
    source: CopySource;
    target: CopyTarget;
    /* In copy order. */
    kinds: TenantDataKind[];
    pageSize: TenantDataPageSize;
    runner: PipelineRunner.Interface;
    afterBatch: TenantCopier.Params["afterBatch"];
}

/* One call of the copier: goes on from a checkpoint until it's told to stop, or everything is done. */
export class TenantCopyRun {
    public constructor(private readonly params: TenantCopyRunParams) {}

    public async execute(from: TenantCopier.Checkpoint): Promise<TenantCopier.RunResult> {
        let checkpoint = from;
        const save = async (next: TenantCopier.Checkpoint) => {
            checkpoint = next;
            const decision = await this.params.afterBatch?.(next);
            return decision ?? "continue";
        };
        const report = await this.runStages(from, save);
        return { checkpoint: report ? null : checkpoint, stats: checkpoint.stats, report };
    }

    /* Answers `null` when it was told to stop. */
    private async runStages(
        from: TenantCopier.Checkpoint,
        save: (checkpoint: TenantCopier.Checkpoint) => Promise<TenantCopier.Decision>
    ): Promise<TenantCopier.Report | null> {
        const { source, target, kinds, pageSize } = this.params;
        let checkpoint = from;

        if (checkpoint.stage === "check") {
            const { stats } = checkpoint;
            const check = new CheckStage(source, target, pageSize);
            const isDone = await check.run(kinds, checkpoint.place, place => {
                return save({ stage: "check", place, stats });
            });
            checkpoint = { stage: "copy", place: null, stats };
            if (!isDone || (await save(checkpoint)) === "stop") {
                return null;
            }
        }

        if (checkpoint.stage === "copy") {
            const { checkpoint: stoppedAt, stats } = await this.copy(checkpoint.place, place => {
                return save({ stage: "copy", place, stats: place.stats });
            });
            checkpoint = { stage: "verify", place: null, stats };
            if (stoppedAt || (await save(checkpoint)) === "stop") {
                return null;
            }
        }

        if (checkpoint.stage === "verify") {
            const { stats } = checkpoint;
            const verify = new VerifyStage(source, target, pageSize, stats.transferred);
            const counts = await verify.run(kinds, checkpoint.place, place => {
                return save({ stage: "verify", place, stats });
            });
            if (!counts) {
                return null;
            }
            const unrecognised = UnrecognisedRecords.none().toData();
            checkpoint = { stage: "report", place: { after: null, counts, unrecognised }, stats };
            if ((await save(checkpoint)) === "stop") {
                return null;
            }
        }

        const { stats, place } = checkpoint;
        const report = new ReportStage(source);
        return report.run(place, place => save({ stage: "report", place, stats }));
    }

    private copy(
        from: PipelineRunner.Checkpoint | null,
        afterBatch: (place: PipelineRunner.Checkpoint) => Promise<TenantCopier.Decision>
    ): Promise<PipelineRunner.RunResult> {
        const { source, target, kinds, pageSize, runner } = this.params;
        kinds.forEach((kind, index) => {
            const step = new CopyStep(kind, source, target);
            const before = index === 0 ? [new ClearTarget(target, kinds)] : [];
            runner.register(...step.createPipelines(pageSize, before));
        });
        return runner.run({
            from: from ?? undefined,
            flushEvery: pageSize.limit,
            maxBatchBytes: pageSize.maxBytes,
            afterBatch
        });
    }
}
