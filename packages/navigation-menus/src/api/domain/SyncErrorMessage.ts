import { NavigationMenuValidationError } from "./errors.js";

/** A copy's `syncErrors` message: validation issues name the node and the issue code. */
export class SyncErrorMessage {
    /** Issues a message names; the rest are counted. */
    private static readonly MAX_NAMED_ISSUES = 5;

    static describe(error: Error): string {
        if (!(error instanceof NavigationMenuValidationError)) {
            return error.message;
        }
        const messages = error.data.issues.map(issue =>
            issue.nodeId ? `Node ${issue.nodeId}: ${issue.code}` : issue.message
        );
        if (messages.length === 0) {
            return error.message;
        }
        const named = messages.slice(0, SyncErrorMessage.MAX_NAMED_ISSUES).join("; ");
        const more = messages.length - SyncErrorMessage.MAX_NAMED_ISSUES;
        return more > 0 ? `${named} (+${more} more)` : named;
    }
}
