import { Result } from "@webiny/feature/admin";
import { ListFoldersByParentIdsRepository as RepositoryAbstraction } from "../abstractions.js";
import { LoadedFoldersCache } from "~/features/folders/abstractions.js";

class ListFoldersByParentIdsRepositoryWithLoadedCacheImpl
    implements RepositoryAbstraction.Interface
{
    constructor(
        private loadedCache: LoadedFoldersCache.Interface,
        private decoratee: RepositoryAbstraction.Interface
    ) {}

    async execute(parentIds: string[]): RepositoryAbstraction.Return {
        if (this.loadedCache.count() === 0) {
            const result = await this.decoratee.execute(parentIds);
            if (result.isOk()) {
                this.loadedCache.addItems(parentIds);
            }
            return result;
        }

        // Find folder IDs that are not in the cache
        const missingParentIds = parentIds.filter(
            parentId => !this.loadedCache.getItems().includes(parentId)
        );

        if (missingParentIds.length === 0) {
            // Nothing new to load.
            return Result.ok();
        }

        const result = await this.decoratee.execute(missingParentIds);
        if (result.isOk()) {
            this.loadedCache.addItems(missingParentIds);
        }
        return result;
    }
}

export const RepositoryWithLoadedCache = RepositoryAbstraction.createDecorator({
    decorator: ListFoldersByParentIdsRepositoryWithLoadedCacheImpl,
    dependencies: [LoadedFoldersCache]
});
