import { BaseError } from "@webiny/feature/api";
import type { ActivityTargetType } from "./types.js";

/** How many target ids the message names before summarising the rest. */
const NAMED_IN_MESSAGE = 5;

export interface ActivityRecordPurgeStalledErrorData {
    targetType: ActivityTargetType;
    targetIds: string[];
}

/**
 * A purge pass removed nothing while records remain. Retrying would loop until the task timed out,
 * so the purge stops and reports this instead.
 */
export class ActivityRecordPurgeStalledError extends BaseError<ActivityRecordPurgeStalledErrorData> {
    override readonly code = "ActivityLog/Record/PurgeStalledError" as const;

    constructor(data: ActivityRecordPurgeStalledErrorData) {
        const named = data.targetIds
            .slice(0, NAMED_IN_MESSAGE)
            .map(id => `"${id}"`)
            .join(", ");
        const rest = data.targetIds.length - NAMED_IN_MESSAGE;
        const more = rest > 0 ? ` and ${rest} more` : "";

        super({
            message:
                `Stalled removing activity records for ${data.targetType} ${named}${more}: ` +
                `records remain but none could be deleted.`,
            data
        });
    }
}
