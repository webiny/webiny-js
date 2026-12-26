export const StepRunTaskStatus = {
    Pending: "pending",
    Running: "running",
    Done: "done",
    Failed: "failed",
    Aborted: "aborted"
} as const;

export type StepRunTaskStatus = (typeof StepRunTaskStatus)[keyof typeof StepRunTaskStatus];
