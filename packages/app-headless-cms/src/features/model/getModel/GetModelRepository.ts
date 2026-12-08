import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ModelNotFoundError } from "~/domain/contentModel/errors.js";
import { ModelsCache } from "~/features/model/abstractions.js";
import type { CmsModel } from "~/types.js";
import { GetModelRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetModelGateway } from "./abstractions.js";

function isFullModel(model: CmsModel): boolean {
    return Array.isArray(model.layout) && model.fields.some(f => f.renderer != null);
}

class GetModelRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: ModelsCache.Interface,
        private gateway: GetModelGateway.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        const cached = this.cache.getItem(item => item.modelId === params.modelId);
        if (cached && isFullModel(cached)) {
            return Result.ok(cached);
        }

        let model: CmsModel | null;
        try {
            model = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!model) {
            return Result.fail(new ModelNotFoundError(params.modelId));
        }

        if (cached) {
            this.cache.updateItems(item => (item.modelId === model.modelId ? model : item));
        }

        return Result.ok(model);
    }
}

export const GetModelRepository = RepositoryAbstraction.createImplementation({
    implementation: GetModelRepositoryImpl,
    dependencies: [ModelsCache, GetModelGateway]
});
