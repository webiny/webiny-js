import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ModelsCache } from "~/features/model/abstractions.js";
import { CancelDeleteModelRepository as RepositoryAbstraction } from "./abstractions.js";
import { CancelDeleteModelGateway } from "./abstractions.js";

class CancelDeleteModelRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: ModelsCache.Interface,
        private gateway: CancelDeleteModelGateway.Interface
    ) {}

    async execute(modelId: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(modelId);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.updateItems(item =>
            item.modelId === modelId ? { ...item, isBeingDeleted: false } : item
        );

        return Result.ok();
    }
}

export const CancelDeleteModelRepository = RepositoryAbstraction.createImplementation({
    implementation: CancelDeleteModelRepositoryImpl,
    dependencies: [ModelsCache, CancelDeleteModelGateway]
});
