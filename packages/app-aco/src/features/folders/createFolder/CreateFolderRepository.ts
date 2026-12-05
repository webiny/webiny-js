import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { FoldersContext } from "~/features/folders/abstractions.js";
import { FoldersCache } from "~/features/folders/abstractions.js";
import type { FolderGatewayDto } from "./abstractions.js";
import { CreateFolderGateway } from "./abstractions.js";
import { CreateFolderRepository as RepositoryAbstraction } from "./abstractions.js";
import { Folder } from "~/domain/folder/Folder.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";

class CreateFolderRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: FoldersCache.Interface,
        private foldersContext: FoldersContext.Interface,
        private gateway: CreateFolderGateway.Interface
    ) {}

    async execute(folder: Folder): RepositoryAbstraction.Return {
        const dto: FolderGatewayDto = {
            title: folder.title,
            slug: folder.slug,
            permissions: folder.permissions,
            type: this.foldersContext.type,
            parentId: folder.parentId,
            extensions: folder.extensions
        };

        let result: FolderDto;
        try {
            result = await this.gateway.execute(dto);
        } catch (error) {
            const gatewayError = GatewayError.from(error);
            return Result.fail(gatewayError);
        }

        const created = Folder.create(result);
        this.cache.addItems([created]);
        return Result.ok(created);
    }
}

export const CreateFolderRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateFolderRepositoryImpl,
    dependencies: [FoldersCache, FoldersContext, CreateFolderGateway]
});
