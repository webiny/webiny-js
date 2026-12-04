import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";

/**
 * The watch ids of a page: its own entry, its translation root and the "any page" id.
 */
export const getPageWatchIds = (page: WbPage): string[] => {
    const rootEntryId = page.properties?.sourcePage ?? page.entryId;
    return [...new Set([`wbPage:${page.entryId}`, `wbPage:${rootEntryId}`, "wbPages:any"])];
};
