import type { RevisionPublishAction } from "./Revisions/abstractions.js";

/** The error toast of a revision the server refused to publish or roll back to for its issues. */
export class RevisionIssuesPointer {
    private constructor(
        readonly message: string,
        readonly actionLabel: string
    ) {}

    static create(
        serverMessage: string,
        action: RevisionPublishAction,
        version: number
    ): RevisionIssuesPointer {
        let verb = "published";
        if (action === "rollback") {
            verb = "rolled back to";
        }
        const pointer = `Revision ${version} has errors, so it can't be ${verb}. Open it to see them.`;
        const lead = serverMessage.trim();
        let message = pointer;
        if (lead !== "") {
            message = `${lead} ${pointer}`;
        }
        return new RevisionIssuesPointer(message, `Open revision ${version}`);
    }
}
