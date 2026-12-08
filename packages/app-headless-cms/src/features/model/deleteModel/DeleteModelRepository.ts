import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ModelsCache } from "~/features/model/abstractions.js";
import { DeleteModelRepository as RepositoryAbstraction } from "./abstractions.js";
import { DeleteModelGateway } from "./abstractions.js";
import { type DeleteModelResult } from "./abstractions.js";

class DeleteModelRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: ModelsCache.Interface,
        private gateway: DeleteModelGateway.Interface
    ) {}

    async execute(modelId: string, confirmation: string): RepositoryAbstraction.Return {
        let result: DeleteModelResult;
        try {
            result = await this.gateway.execute(modelId, confirmation);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.updateItems(item =>
            item.modelId === modelId ? { ...item, isBeingDeleted: true } : item
        );

        return Result.ok(result);
    }
}

export const DeleteModelRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteModelRepositoryImpl,
    dependencies: [ModelsCache, DeleteModelGateway]
});
