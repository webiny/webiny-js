import { createAbstraction } from "@webiny/feature/api";

export interface IScheduledPublishRun {
    /** Runs the callback with the scheduled-run flag set on its async call chain. */
    run<T>(fn: () => Promise<T>): Promise<T>;
    /** Whether a scheduled action is being executed on this call chain. */
    isActive(): boolean;
}

/**
 * Set while the scheduler executes any scheduled action, not only publishes (force publish spec,
 * section 3, decision 7). A scheduled publish runs later as the scheduling user and fires the same before-publish hooks;
 * `ApprovedReviewPublishRule` never grants the force publish override while the flag is set.
 */
export const ScheduledPublishRun = createAbstraction<IScheduledPublishRun>(
    "CmsWorkflows/ScheduledPublishRun"
);

export namespace ScheduledPublishRun {
    export type Interface = IScheduledPublishRun;
}
