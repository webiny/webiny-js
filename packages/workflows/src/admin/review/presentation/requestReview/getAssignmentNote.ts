const POOL_NOTE = "Goes to the team pool. Anyone in the team can take it over.";
const AUTOMATIC_NOTE = "Assigned automatically to someone in the team.";

/*
 * The line that explains who gets a people step nobody picks a person for. AI and automation
 * steps, and steps with a manual pick, have none. Pure.
 */
export const getAssignmentNote = (
    type: string,
    allowManualPick: boolean,
    assignedAutomatically: boolean
): string | null => {
    if (type === "ai" || type === "automation" || allowManualPick) {
        return null;
    }
    if (assignedAutomatically) {
        return AUTOMATIC_NOTE;
    }
    return POOL_NOTE;
};
