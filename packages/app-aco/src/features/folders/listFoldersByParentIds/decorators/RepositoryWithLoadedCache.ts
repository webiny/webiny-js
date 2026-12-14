import { Result } from "@webiny/feature/admin";
import { ListFoldersByParentIdsRepository as RepositoryAbstraction } from "../abstractions.js";
import { LoadedFoldersCache } from "~/features/folders/abstractions.js";

class ListFoldersByParentIdsRepositoryWithLoadedCacheImpl
    implements RepositoryAbstraction.Interface
{
    // Requests that are still running, by parent ID.
    private inFlight = new Map<string, RepositoryAbstraction.Return>();

    constructor(
        private loadedCache: LoadedFoldersCache.Interface,
        private decoratee: RepositoryAbstraction.Interface
    ) {}

    async execute(parentIds: string[]): RepositoryAbstraction.Return {
        const loadedIds = this.loadedCache.getItems();
        const pending = new Set<RepositoryAbstraction.Return>();
        const missingParentIds: string[] = [];

        for (const parentId of parentIds) {
            if (loadedIds.includes(parentId)) {
                continue;
            }
            const request = this.inFlight.get(parentId);
            if (request) {
                // Another call is already loading this ID; wait for its outcome.
                pending.add(request);
            } else if (!missingParentIds.includes(parentId)) {
                missingParentIds.push(parentId);
            }
        }

        if (missingParentIds.length > 0) {
            pending.add(this.load(missingParentIds));
        }

        const results = await Promise.all(pending);
        return results.find(result => result.isFail()) ?? Result.ok();
    }

    private load(parentIds: string[]): RepositoryAbstraction.Return {
        const request = this.decoratee
            .execute(parentIds)
            .then(result => {
                if (result.isOk()) {
                    // Only mark IDs as loaded once their folders are in the cache.
                    this.loadedCache.addItems(parentIds);
                }
                return result;
            })
            .finally(() => {
                for (const parentId of parentIds) {
                    if (this.inFlight.get(parentId) === request) {
                        this.inFlight.delete(parentId);
                    }
                }
            });

        for (const parentId of parentIds) {
            this.inFlight.set(parentId, request);
        }

        return request;
    }
}

export const RepositoryWithLoadedCache = RepositoryAbstraction.createDecorator({
    decorator: ListFoldersByParentIdsRepositoryWithLoadedCacheImpl,
    dependencies: [LoadedFoldersCache]
});
