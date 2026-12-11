import { BaseError } from "@webiny/feature/api";

/**
 * The caller may not read this timeline.
 *
 * Deliberately says nothing about why. "You may not read timelines", "you may not read this entry"
 * and "you may not filter by person" are all this error: telling them apart would let a caller
 * without access learn things it should not, including whether a target exists.
 */
export class ActivityTimelineNotAuthorizedError extends BaseError {
    override readonly code = "ActivityLog/Timeline/NotAuthorized" as const;

    constructor() {
        super({ message: "Not authorized to read activity for this target." });
    }
}
