import type { SettingsUserName } from "./SettingsUserName.js";
import type { SettingsUserVm } from "./SettingsUserVm.js";
import { getUserInitials } from "./getUserInitials.js";
import { DELETED_USER_SUB_LINE } from "./userCopy.js";

/*
 * The user part of a table row: the label (muted with a sub line when deleted, else the team names
 * as the sub line) and the avatar initials of a found user; the rest show an icon avatar.
 */
export const buildSettingsUserVm = (userId: string, name: SettingsUserName): SettingsUserVm => {
    const deleted = name.state === "deleted";

    let subLine: string | null = null;
    if (deleted) {
        subLine = DELETED_USER_SUB_LINE;
    } else if (name.teamNames.length > 0) {
        subLine = name.teamNames.join(", ");
    }

    let initials: string | null = null;
    if (name.state === "found") {
        initials = getUserInitials(name.label);
    }

    return { userId, label: name.label, muted: deleted, initials, subLine };
};
