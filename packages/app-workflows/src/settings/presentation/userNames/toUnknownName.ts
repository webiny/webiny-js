import type { ExclusionUserName } from "~/settings/presentation/exclusionsPage/ExclusionsSource.js";

// A user the page has no name for yet: the row shows the raw id (R321).
export const toUnknownName = (userId: string): ExclusionUserName => {
    return { userId, label: userId, state: "unknown", teamNames: [] };
};
