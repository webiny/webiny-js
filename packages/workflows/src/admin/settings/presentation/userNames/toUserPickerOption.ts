import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";

/*
 * A user search result of an Add dialog (R324, Q64): the user's teams as the description. A user
 * who cannot be picked (already in the list) is listed disabled with the given note.
 */
export const toUserPickerOption = (
    user: WorkflowUserSummary,
    note: string | null
): PickerOption => {
    return {
        id: user.id,
        label: user.displayName,
        description: user.teams.length > 0 ? user.teams.map(team => team.name).join(", ") : null,
        warning: null,
        muted: false,
        disabled: note !== null,
        icon: null,
        note
    };
};
