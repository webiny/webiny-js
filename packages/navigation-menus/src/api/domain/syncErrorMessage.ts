import { NavigationMenuValidationError } from "./errors.js";

/** A copy's `syncErrors` message: validation issues name the node and the issue code. */
export const syncErrorMessage = (error: Error): string => {
    if (!(error instanceof NavigationMenuValidationError)) {
        return error.message;
    }
    const messages = error.data.issues.map(issue =>
        issue.nodeId ? `Node ${issue.nodeId}: ${issue.code}` : issue.message
    );
    return messages.length > 0 ? messages.join("; ") : error.message;
};
