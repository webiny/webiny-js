import { BaseError } from "@webiny/feature/api";

export interface ActivitySummarySweepStalledErrorData {
    /** How many records qualified in the batch that could not be cleared. */
    records: number;
}

/**
 * A sweep found records holding abandoned values and could clear none of them. Moving past them
 * would leave content behind silently, and reading the same batch again would loop until the task
 * timed out, so the sweep stops and reports this instead.
 */
export class ActivitySummarySweepStalledError extends BaseError<ActivitySummarySweepStalledErrorData> {
    override readonly code = "ActivityLog/Record/SweepStalledError" as const;

    constructor(data: ActivitySummarySweepStalledErrorData) {
        super({
            message:
                `Stalled sweeping activity summary values: ${data.records} record(s) qualify ` +
                `but none could be cleared.`,
            data
        });
    }
}
