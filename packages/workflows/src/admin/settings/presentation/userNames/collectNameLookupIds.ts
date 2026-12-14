import type { SettingsUserName } from "~/admin/settings/presentation/userNames/SettingsUserName.js";

// A row of a settings list that names a user: an exclusion, a publishing override.
export interface UserListEntry {
    userId: string;
}

/*
 * The distinct user ids of the list the page still has to name (R321): no name yet, or still
 * `unknown` after a failed lookup. Found and deleted users are never asked again.
 */
export const collectNameLookupIds = (
    list: UserListEntry[],
    known: ReadonlyMap<string, SettingsUserName>
): string[] => {
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const exclusion of list) {
        const userId = exclusion.userId;
        if (seen.has(userId)) {
            continue;
        }
        seen.add(userId);
        const name = known.get(userId);
        if (name !== undefined && name.state !== "unknown") {
            continue;
        }
        ids.push(userId);
    }
    return ids;
};
