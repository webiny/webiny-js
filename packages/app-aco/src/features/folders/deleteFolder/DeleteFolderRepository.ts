import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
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
            const gatewayError = GatewayError.from(error);
            return Result.fail(gatewayError);
        }

        this.cache.removeItems(f => f.id === id);
        return Result.ok();
    }
}

export const DeleteFolderRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteFolderRepositoryImpl,
    dependencies: [FoldersCache, DeleteFolderGateway]
});
