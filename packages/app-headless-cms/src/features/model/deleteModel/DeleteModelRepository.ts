import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ModelsCache } from "~/features/model/abstractions.js";
import {
    DeleteModelRepository as RepositoryAbstraction,
    DeleteModelGateway,
    type DeleteModelResult
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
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
