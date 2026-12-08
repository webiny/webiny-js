import type { Folder } from "~/domain/folder/Folder.js";
import { type IListCache } from "~/features/folders/cache/ListCache.js";
import { ListCache } from "~/features/folders/cache/ListCache.js";

export class FoldersCacheFactory {
    private cache: Map<string, IListCache<Folder>> = new Map();

    getCache(namespace: string) {
        const cacheKey = this.getCacheKey(namespace);

        if (!this.cache.has(cacheKey)) {
            this.cache.set(cacheKey, new ListCache<Folder>());
        }

        return this.cache.get(cacheKey) as ListCache<Folder>;
    }

    /** Every folder type's cache created so far. */
    getCaches() {
        return [...this.cache.values()];
    }

    private getCacheKey(namespace: string) {
        return namespace;
    }
}

export const folderCacheFactory = new FoldersCacheFactory();
