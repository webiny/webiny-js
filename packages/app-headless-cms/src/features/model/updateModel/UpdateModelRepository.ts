import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ModelsCache } from "~/features/model/abstractions.js";
import type { CmsModel } from "~/types.js";
import { UpdateModelRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdateModelGateway } from "./abstractions.js";

class UpdateModelRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: ModelsCache.Interface,
        private gateway: UpdateModelGateway.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let model: CmsModel;
        try {
            model = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.updateItems(item => (item.modelId === model.modelId ? model : item));

        return Result.ok(model);
    }
}

export const UpdateModelRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateModelRepositoryImpl,
    dependencies: [ModelsCache, UpdateModelGateway]
});
