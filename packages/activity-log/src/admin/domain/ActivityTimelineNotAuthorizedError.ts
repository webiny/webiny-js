import { BaseError } from "@webiny/feature/admin";

/**
 * The reader may not read this timeline, or may not filter it by person. The same code as the
 * API's: an error the API returns arrives as a `DomainError` with it, and `error.is(code)`
 * recognises either.
 */
export class ActivityTimelineNotAuthorizedError extends BaseError {
    override readonly code = "ActivityLog/Timeline/NotAuthorized" as const;

    constructor() {
        super({ message: "Not authorized to read activity for this target." });
    }
}
