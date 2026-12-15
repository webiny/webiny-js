import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import type { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";

/*
 * The names of the teams the form knows by id (R307): the team search results, the chosen teams
 * (their labels win) and the found rule teams. A deleted team has no name to show.
 */
export const getTeamNames = (
    options: PickerOption[],
    selected: PickerOption[],
    references: RuleReferences
): ReadonlyMap<string, string> => {
    const names = new Map<string, string>();
    for (const option of options) {
        names.set(option.id, option.label);
    }
    references.teams.forEach((label, id) => {
        if (label.state === "found") {
            names.set(id, label.label);
        }
    });
    for (const option of selected) {
        names.set(option.id, option.label);
    }
    return names;
};
