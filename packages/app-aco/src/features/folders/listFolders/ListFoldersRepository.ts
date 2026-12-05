import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { Folder } from "~/domain/folder/Folder.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import { ListFoldersRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListFoldersGateway } from "./abstractions.js";
import { FoldersCache } from "~/features/folders/abstractions.js";
import { FoldersContext } from "~/features/folders/abstractions.js";

class ListFoldersRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private foldersContext: FoldersContext.Interface,
        private cache: FoldersCache.Interface,
        private gateway: ListFoldersGateway.Interface
    ) {}

    async execute(): RepositoryAbstraction.Return {
        let items: FolderDto[];
        try {
            items = await this.gateway.execute(this.foldersContext.type);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.clear();
        this.cache.addItems(items.map(item => Folder.create(item)));
        return Result.ok();
    }
}

export const ListFoldersRepository = RepositoryAbstraction.createImplementation({
    implementation: ListFoldersRepositoryImpl,
    dependencies: [FoldersContext, FoldersCache, ListFoldersGateway]
});
