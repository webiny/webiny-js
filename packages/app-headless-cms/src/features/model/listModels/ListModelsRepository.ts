import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ModelsCache } from "~/features/model/abstractions.js";
import type { CmsModel } from "~/types.js";
import { ListModelsRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListModelsGateway } from "./abstractions.js";

class ListModelsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: ModelsCache.Interface,
        private gateway: ListModelsGateway.Interface
    ) {}

    async execute(): RepositoryAbstraction.Return {
        if (this.cache.hasItems()) {
            return Result.ok(this.cache.getItems());
        }

        let items: CmsModel[];
        try {
            items = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.setItems(items);

        return Result.ok(this.cache.getItems());
    }
}

export const ListModelsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListModelsRepositoryImpl,
    dependencies: [ModelsCache, ListModelsGateway]
});
