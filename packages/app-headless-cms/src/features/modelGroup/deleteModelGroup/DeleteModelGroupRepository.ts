import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ModelGroupsCache } from "~/features/modelGroup/abstractions.js";
import {
    DeleteModelGroupRepository as RepositoryAbstraction,
    DeleteModelGroupGateway
} from "./abstractions.js";

class DeleteModelGroupRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: ModelGroupsCache.Interface,
        private gateway: DeleteModelGroupGateway.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        this.cache.removeItems(group => group.id === id);
        return Result.ok();
    }
}

export const DeleteModelGroupRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteModelGroupRepositoryImpl,
    dependencies: [ModelGroupsCache, DeleteModelGroupGateway]
});
