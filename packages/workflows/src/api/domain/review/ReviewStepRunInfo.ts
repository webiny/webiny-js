import type { StepRunTaskStatus } from "~/shared/review/StepRunTaskStatus.js";
import type { StepRunOutcome } from "./types.js";

export interface ReviewStepRunInfo {
    taskId: string;
    status: StepRunTaskStatus;
    startedOn: string | null;
    finishedOn: string | null;
    iterations: number;
    outcome: StepRunOutcome | null;
    reason: string | null;
}
