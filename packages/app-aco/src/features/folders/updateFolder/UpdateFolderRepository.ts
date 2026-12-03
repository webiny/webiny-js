import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Folder } from "~/domain/folder/Folder.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import { FoldersCache } from "../abstractions.js";
import { UpdateFolderRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdateFolderGateway } from "./abstractions.js";

class UpdateFolderRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: FoldersCache.Interface,
        private gateway: UpdateFolderGateway.Interface
    ) {}

    async execute(folder: Folder): RepositoryAbstraction.Return {
        let result: FolderDto;
        try {
            result = await this.gateway.execute({
                id: folder.id,
                title: folder.title,
                slug: folder.slug,
                extensions: folder.extensions,
                parentId: folder.parentId,
                permissions: folder.permissions
            });
        } catch (error) {
            const gatewayError = GatewayError.from(error);
            return Result.fail(gatewayError);
        }

        const updated = Folder.create(result);

        this.cache.updateItems(f => {
            if (f.id === folder.id) {
                return updated;
            }

            return Folder.create(f);
        });

        return Result.ok(updated);
    }
}

export const UpdateFolderRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateFolderRepositoryImpl,
    dependencies: [FoldersCache, UpdateFolderGateway]
});
