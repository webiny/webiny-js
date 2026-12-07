import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { Folder } from "~/domain/folder/Folder.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import { FolderNotFoundError } from "~/domain/folder/errors.js";
import { GetFolderRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetFolderGateway } from "./abstractions.js";
import { FoldersCache } from "~/features/folders/abstractions.js";

class GetFolderRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: FoldersCache.Interface,
        private gateway: GetFolderGateway.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        let dto: FolderDto | null;
        try {
            dto = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!dto) {
            return Result.fail(new FolderNotFoundError(id));
        }

        const folder = Folder.create(dto);
        this.cache.addItems([folder]);
        return Result.ok(folder);
    }
}

export const GetFolderRepository = RepositoryAbstraction.createImplementation({
    implementation: GetFolderRepositoryImpl,
    dependencies: [FoldersCache, GetFolderGateway]
});
