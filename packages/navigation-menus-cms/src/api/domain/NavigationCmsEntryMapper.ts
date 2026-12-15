import type { CmsEntry } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import type { NavigationCmsEntry } from "./NavigationCmsEntry.js";

/** Reads the fields navigation menus use from a CMS entry. */
export class NavigationCmsEntryMapper {
    static fromCmsEntry(entry: CmsEntry): NavigationCmsEntry {
        const result: NavigationCmsEntry = {
            modelId: entry.modelId,
            id: entry.id,
            entryId: entry.entryId,
            createdOn: entry.createdOn,
            values: entry.values
        };
        if (entry.firstPublishedOn) {
            result.firstPublishedOn = entry.firstPublishedOn;
        }
        if (entry.lastPublishedOn) {
            result.lastPublishedOn = entry.lastPublishedOn;
        }
        return result;
    }
}
