import type { NavigationMenuSyncMode } from "./NavigationMenuSettingsRecord.js";

export const isPublishingMode = (mode: NavigationMenuSyncMode | undefined): boolean => {
    return mode === "publish" || mode === "publishWhenTranslated";
};
