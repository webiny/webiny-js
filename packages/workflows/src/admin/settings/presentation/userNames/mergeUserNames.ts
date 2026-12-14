import type { WorkflowUserList } from "~/admin/editor/domain/types.js";
import type { SettingsUserName } from "~/admin/settings/presentation/userNames/SettingsUserName.js";
import { DELETED_USER_LABEL } from "./userCopy.js";

/*
 * The known names plus one `listUsers({ ids })` answer (R321, D117): a returned user is found
 * with its display name, an id in `missingIds` is `Deleted user`. Returns a new map.
 */
export const mergeUserNames = (
    known: ReadonlyMap<string, SettingsUserName>,
    result: WorkflowUserList
): Map<string, SettingsUserName> => {
    const names = new Map(known);
    for (const user of result.users) {
        names.set(user.id, {
            userId: user.id,
            label: user.displayName,
            state: "found",
            teamNames: user.teams.map(team => team.name)
        });
    }
    for (const userId of result.missingIds) {
        names.set(userId, { userId, label: DELETED_USER_LABEL, state: "deleted", teamNames: [] });
    }
    return names;
};
