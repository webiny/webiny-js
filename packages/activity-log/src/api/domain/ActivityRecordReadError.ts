import { BaseError } from "@webiny/feature/api";

/** Reading activity records failed: listing a target's records, or finding stale summary values. */
export class ActivityRecordReadError extends BaseError<{ error: Error }> {
    override readonly code = "ActivityLog/Record/ReadError" as const;

    constructor(error: Error) {
        super({ message: error.message, data: { error } });
    }
}
