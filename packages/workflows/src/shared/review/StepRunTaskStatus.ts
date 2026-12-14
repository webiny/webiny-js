/*
 * How the background task of a step attempt stands, in workflows' own words (R257). The API maps
 * its task statuses to these five (`success` becomes `done`). The value object and the union share
 * one name, as the contract names the union.
 */
export const StepRunTaskStatus = {
    Pending: "pending",
    Running: "running",
    Done: "done",
    Failed: "failed",
    Aborted: "aborted"
} as const;

export type StepRunTaskStatus = (typeof StepRunTaskStatus)[keyof typeof StepRunTaskStatus];
