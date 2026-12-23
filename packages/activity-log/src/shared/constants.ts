/**
 * The task that clears the summary values left on records whose summary job never ran. The weekly
 * EventBridge rule in `project-aws` starts it by this id, through `@webiny/api-composition-aws`.
 */
export const SWEEP_STALE_SUMMARY_VALUES_TASK_ID = "activityLogSweepStaleValues";

/**
 * Model tag that turns the activity log off for the model's entries, shared with comments.
 * Internal models (Tenant, Language, Webhook...) carry it.
 */
export const COLLABORATION_DISABLED_TAG = "$collaboration:false";
