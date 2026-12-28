import { RootPageId } from "./RootPageId.js";
import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";

export class WbPageWatchIds {
    static readonly ANY = "wbPages:any";

    static page(entryId: string): string {
        return `wbPage:${entryId}`;
    }

    static node(entryId: string, rootEntryId: string): string[] {
        return [...new Set([WbPageWatchIds.page(entryId), WbPageWatchIds.page(rootEntryId)])];
    }

    static event(page: WbPage): string[] {
        const rootPageId = RootPageId.from(page.entryId, page.properties?.sourcePage);
        const rootEntryId = rootPageId.toString();
        const pageIds = [WbPageWatchIds.page(page.entryId), WbPageWatchIds.page(rootEntryId)];
        return [...new Set([...pageIds, WbPageWatchIds.ANY])];
    }
}
