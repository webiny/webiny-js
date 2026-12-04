import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationPage } from "./NavigationPage.js";

export const toNavigationPage = (entry: CmsEntry): NavigationPage => {
    const properties = entry.values.properties ?? {};
    const page: NavigationPage = {
        entryId: entry.entryId,
        rootEntryId: properties.sourcePage ?? entry.entryId,
        title: properties.title ?? ""
    };
    if (properties.path !== undefined) {
        page.path = properties.path;
    }
    if (properties.language !== undefined) {
        page.language = properties.language;
    }
    if (entry.lastPublishedOn) {
        page.lastPublishedOn = entry.lastPublishedOn;
    }
    return page;
};
