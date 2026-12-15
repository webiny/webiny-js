export class RequestReviewNotes {
    private static readonly POOL_NOTE =
        "Goes to the team pool. Anyone in the team can take it over.";

    private static readonly AUTOMATIC_NOTE = "Assigned automatically to someone in the team.";

    /*
     * The line that explains who gets a people step nobody picks a person for. AI and automation
     * steps, and steps with a manual pick, have none. Pure.
     */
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

    /*
     * The note of a step nobody but the requester can review: it names the step's teams when the
     * workflow lists them. Pure.
     */
    static nobodyEligible(teamNames: string[]): string {
        const teams = RequestReviewNotes.joinTeamNames(teamNames);
        const where = teams === "" ? "" : ` in ${teams}`;
        return `Nobody${where} other than you can review this step. Ask a workflow manager to add reviewers.`;
    }

    /*
     * Team names as a sentence part: "A", "A and B", "A, B and C". Empty for no names. Pure.
     */
    static joinTeamNames(names: string[]): string {
        if (names.length <= 1) {
            return names.join("");
        }
        return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
    }
}
