export class RequestReviewNotes {
    private static readonly POOL_NOTE =
        "Goes to the team pool. Anyone in the team can take it over.";

    private static readonly AUTOMATIC_NOTE = "Assigned automatically to someone in the team.";

    static assignment(
        type: string,
        allowManualPick: boolean,
        assignedAutomatically: boolean
    ): string | null {
        if (type === "ai" || type === "automation" || allowManualPick) {
            return null;
        }
        if (assignedAutomatically) {
            return RequestReviewNotes.AUTOMATIC_NOTE;
        }
        return RequestReviewNotes.POOL_NOTE;
    }

    static nobodyEligible(teamNames: string[]): string {
        const teams = RequestReviewNotes.joinTeamNames(teamNames);
        const where = teams === "" ? "" : ` in ${teams}`;
        return `Nobody${where} other than you can review this step. Ask a workflow manager to add reviewers.`;
    }

    static joinTeamNames(names: string[]): string {
        if (names.length <= 1) {
            return names.join("");
        }
        return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
    }
}
