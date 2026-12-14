import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { Folder } from "~/domain/folder/Folder.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import { ListFoldersByParentIdsRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListFoldersByParentIdsGateway } from "./abstractions.js";
import { FoldersCache } from "~/features/folders/abstractions.js";
import { FoldersContext } from "~/features/folders/abstractions.js";

class ListFoldersByParentIdsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private foldersContext: FoldersContext.Interface,
        private cache: FoldersCache.Interface,
        private gateway: ListFoldersByParentIdsGateway.Interface
    ) {}

    async execute(parentIds: string[]): RepositoryAbstraction.Return {
        let items: FolderDto[];
        try {
            items = await this.gateway.execute(this.foldersContext.type, parentIds);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.addItems(items.map(item => Folder.create(item)));
        return Result.ok();
    }
}

export const ListFoldersByParentIdsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListFoldersByParentIdsRepositoryImpl,
    dependencies: [FoldersContext, FoldersCache, ListFoldersByParentIdsGateway]
});
