import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";

/** The watch ids of Website Builder pages. */
export class WbPageWatchIds {
    /** The watch id every page event triggers. */
    static readonly ANY = "wbPages:any";

    /** The watch id of one page. */
    static page(entryId: string): string {
        return `wbPage:${entryId}`;
    }

    /** The watch ids of a page node: the page and its translation root. */
    static node(entryId: string, rootEntryId: string): string[] {
        return [...new Set([WbPageWatchIds.page(entryId), WbPageWatchIds.page(rootEntryId)])];
    }

    /** The watch ids of a page event: its own entry, its translation root and the "any page" id. */
    static event(page: WbPage): string[] {
        const rootEntryId = page.properties?.sourcePage ?? page.entryId;
        const pageIds = [WbPageWatchIds.page(page.entryId), WbPageWatchIds.page(rootEntryId)];
        return [...new Set([...pageIds, WbPageWatchIds.ANY])];
    }
}
