import { createAbstraction } from "@webiny/feature/api";
import type { Pipeline } from "~/domain/pipeline/Pipeline.js";
import type { RunStatsData } from "~/domain/pipeline/RunStats.js";
import type { ShardPlaceData } from "~/domain/pipeline/ShardPlace.js";

/* Where a run is, as plain JSON: `run({ from })` continues from it, in any process. */
interface IRunCheckpoint {
    runId: string;
    mergeGroupId: string;
    /* `null` when the merge group's scan hasn't started: its before-hooks run, or run again. */
    shard: ShardPlaceData | null;
    stats: RunStatsData;
}

type RunDecision = "continue" | "stop";

interface IRunOptions {
    from?: IRunCheckpoint;
    /* Records per batch. */
    flushEvery?: number;
    /* Writes a batch earlier once its records are this large. One record can be larger. */
    maxBatchBytes?: number;
    /*
     * Runs after a batch is written, and after a part of a before-hook's work, unless the run is
     * finished. Save the checkpoint here, and answer `stop` to end the run there.
     */
    afterBatch?(checkpoint: IRunCheckpoint): Promise<RunDecision>;
}

interface IRunResult {
    /* Where the run stopped, or `null` when it's finished. */
    checkpoint: IRunCheckpoint | null;
    /* The whole run's, the parts before `from` included. */
    stats: RunStatsData;
}

export interface IPipelineRunner {
    /* Pipelines with the same scanner instance share one scan: the first that accepts a record gets it. */
    register(...pipelines: Pipeline<any, any, any>[]): this;
    run(options?: IRunOptions): Promise<IRunResult>;
}

export const PipelineRunner = createAbstraction<IPipelineRunner>("DataPipeline/PipelineRunner");

export namespace PipelineRunner {
    export type Interface = IPipelineRunner;
    export type RunOptions = IRunOptions;
    export type RunResult = IRunResult;
    export type Checkpoint = IRunCheckpoint;
    export type Decision = RunDecision;
}

/* A runner keeps the pipelines registered with it, so whoever runs more than once needs a new one each time. */
export interface IPipelineRunnerFactory {
    create(): IPipelineRunner;
}

export const PipelineRunnerFactory = createAbstraction<IPipelineRunnerFactory>(
    "DataPipeline/PipelineRunnerFactory"
);

export namespace PipelineRunnerFactory {
    export type Interface = IPipelineRunnerFactory;
}
