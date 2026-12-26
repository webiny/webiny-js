import { createAbstraction } from "@webiny/feature/api";
import type { StepRunTaskIdentity } from "~/api/domain/review/types.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { AiIssue } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewStep } from "~/api/domain/review/types.js";

export interface StepRunnerDecisionOutcome {
    type: "approved" | "rejected";
    comment?: string;
    issues?: AiIssue[];
}

export interface StepRunnerContinueOutcome {
    type: "continue";
    wait?: number;
    state?: Record<string, unknown>;
}

export type StepRunnerOutcome = StepRunnerDecisionOutcome | StepRunnerContinueOutcome;

export interface StepRunnerFailureReasons {
    error: string;
    aborted: string;
    stuck: string;
}

export interface StepRunnerRunParams {
    review: ReviewData;
    step: ReviewStep;
    requester: Actor;
    task: StepRunTaskIdentity;
    iteration: number;
    state: Record<string, unknown> | null;
    signal: AbortSignal;
}

export interface IStepRunner {
    readonly type: string;
    readonly singleRun: boolean;
    readonly failureReasons: StepRunnerFailureReasons;
    maxIterationsReason(step: ReviewStep): string;
    getActor(requester: Actor): Actor;
    run(params: StepRunnerRunParams): Promise<StepRunnerOutcome>;
}

export const StepRunner = createAbstraction<IStepRunner>("StepRunner");

export namespace StepRunner {
    export type Interface = IStepRunner;
    export type Outcome = StepRunnerOutcome;
    export type Params = StepRunnerRunParams;
    export type FailureReasons = StepRunnerFailureReasons;
}
