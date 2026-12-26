import { BaseError } from "@webiny/feature/api";

/** Writing activity records failed: appending, settling a summary, or purging a target's records. */
export class ActivityRecordPersistenceError extends BaseError<{ error: Error }> {
    override readonly code = "ActivityLog/Record/PersistenceError" as const;

    constructor(error: Error) {
        super({ message: error.message, data: { error } });
    }
}
