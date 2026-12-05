import { NavigationMenuValidationError } from "./errors.js";

/** Issues a `syncErrors` message names; the rest are counted. */
const MAX_NAMED_ISSUES = 5;

/** A copy's `syncErrors` message: validation issues name the node and the issue code. */
export const syncErrorMessage = (error: Error): string => {
    if (!(error instanceof NavigationMenuValidationError)) {
        return error.message;
    }
    const messages = error.data.issues.map(issue =>
        issue.nodeId ? `Node ${issue.nodeId}: ${issue.code}` : issue.message
    );
    if (messages.length === 0) {
        return error.message;
    }
    const named = messages.slice(0, MAX_NAMED_ISSUES).join("; ");
    const more = messages.length - MAX_NAMED_ISSUES;
    return more > 0 ? `${named} (+${more} more)` : named;
};
