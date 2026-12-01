import { createAbstraction } from "@webiny/feature/api";

export interface IStepRunScope {
    /** Runs the callback with the step-run flag set on its async call chain. */
    run<T>(fn: () => Promise<T>): Promise<T>;
    /** Whether a workflow step runner is running on this call chain. */
    isActive(): boolean;
}

/**
 * Set around `StepRunner.run`, the code of an AI or automation step (force publish spec,
 * section 3). Steps run as the review's requester, so an app's publish rule must never grant
 * the force publish override while the flag is set.
 */
export const StepRunScope = createAbstraction<IStepRunScope>("Workflows/StepRunScope");

export namespace StepRunScope {
    export type Interface = IStepRunScope;
}
