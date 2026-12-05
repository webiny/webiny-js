import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ModelsCache } from "~/features/model/abstractions.js";
import type { CmsModel } from "~/types.js";
import {
    CloneModelRepository as RepositoryAbstraction,
    CloneModelGateway
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
        }

        this.cache.addItems([model]);

        return Result.ok(model);
    }
}

export const CloneModelRepository = RepositoryAbstraction.createImplementation({
    implementation: CloneModelRepositoryImpl,
    dependencies: [ModelsCache, CloneModelGateway]
});
