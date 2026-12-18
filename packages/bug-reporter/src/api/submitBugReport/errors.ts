import { BaseError } from "@webiny/feature/api";

/*
 * The reporter is not signed in. Filing runs under the server's GitHub token, so this is the
 * difference between "the team reports bugs" and "anyone who can reach the API opens issues and
 * commits files under our PAT".
 */
export class BugReportNotAuthorizedError extends BaseError {
    override readonly code = "BugReporter/BugReport/NotAuthorized" as const;

    constructor() {
        super({ message: "You have to be signed in to report a bug." });
    }
}

export type SubmitBugReportError = BugReportNotAuthorizedError;
