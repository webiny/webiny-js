/**
 * The task that clears the summary values left on records whose summary job never ran. The weekly
 * EventBridge rule in `project-aws` starts it by this id, through `@webiny/api-composition-aws`.
 */
export const SWEEP_STALE_SUMMARY_VALUES_TASK_ID = "activityLogSweepStaleValues";
