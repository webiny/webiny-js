import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ModelsCache } from "~/features/model/abstractions.js";
import type { CmsModel } from "~/types.js";
import { CloneModelRepository as RepositoryAbstraction } from "./abstractions.js";
import { CloneModelGateway } from "./abstractions.js";

class CloneModelRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: ModelsCache.Interface,
        private gateway: CloneModelGateway.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let model: CmsModel;
        try {
            model = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.addItems([model]);

        return Result.ok(model);
    }
}

export const CloneModelRepository = RepositoryAbstraction.createImplementation({
    implementation: CloneModelRepositoryImpl,
    dependencies: [ModelsCache, CloneModelGateway]
});
