import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { RootPageId } from "./RootPageId.js";
import type { NavigationPage } from "./NavigationPage.js";

/** Reads the fields navigation menus use from a published page entry. */
export class NavigationPageMapper {
    static fromCmsEntry(entry: CmsEntry): NavigationPage {
        const properties = entry.values.properties ?? {};
        const rootPageId = RootPageId.from(entry.entryId, properties.sourcePage);
        const page: NavigationPage = {
            entryId: entry.entryId,
            rootEntryId: rootPageId.toString(),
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
    }
}
