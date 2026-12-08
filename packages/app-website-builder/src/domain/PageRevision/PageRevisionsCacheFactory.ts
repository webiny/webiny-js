import { type IListCache } from "./ListCache.js";
import { ListCache } from "./ListCache.js";
import type { PageRevision } from "./PageRevision.js";

export class PageRevisionsCacheFactory {
    private cache: IListCache<PageRevision> = new ListCache<PageRevision>();

    getCache(): IListCache<PageRevision> {
        return this.cache;
    }
}

export const pageRevisionsCacheFactory = new PageRevisionsCacheFactory();
