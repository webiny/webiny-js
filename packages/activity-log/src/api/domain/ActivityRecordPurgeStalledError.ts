import { BaseError } from "@webiny/feature/api";
import type { ActivityTarget } from "./types.js";

/**
 * A purge pass removed nothing while records remain. Retrying would loop until the task timed out,
 * so the purge stops and reports this instead.
 */
export class ActivityRecordPurgeStalledError extends BaseError<{ target: ActivityTarget }> {
    override readonly code = "ActivityLog/Record/PurgeStalledError" as const;

    constructor(target: ActivityTarget) {
        super({
            message:
                `Stalled removing activity records for ${target.type} "${target.id}": records ` +
                `remain but none could be deleted.`,
            data: { target }
        });
    }
}
