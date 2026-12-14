import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DeleteFolderGateway } from "./abstractions.js";
import { DeleteFolderRepository as RepositoryAbstraction } from "./abstractions.js";
import { FoldersCache } from "~/features/folders/abstractions.js";

class DeleteFolderRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: FoldersCache.Interface,
        private gateway: DeleteFolderGateway.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.removeItems(f => f.id === id);
        return Result.ok();
    }
}

export const DeleteFolderRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteFolderRepositoryImpl,
    dependencies: [FoldersCache, DeleteFolderGateway]
});
