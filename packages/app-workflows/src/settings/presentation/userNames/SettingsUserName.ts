// A user of a settings list as the page names it (R321): found by `listUsers`, deleted, or not known yet.
export interface SettingsUserName {
    userId: string;
    // The display name, `Deleted user`, or the raw id while unknown.
    label: string;
    state: "found" | "deleted" | "unknown";
    // The names of the user's teams, sorted; `[]` when the user has none or is not found.
    teamNames: string[];
}
