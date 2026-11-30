import type { SettingsUserName } from "~/settings/presentation/userNames/SettingsUserName.js";

// A user the page has no name for yet: the row shows the raw id (R321).
export const toUnknownName = (userId: string): SettingsUserName => {
    return { userId, label: userId, state: "unknown", teamNames: [] };
};
