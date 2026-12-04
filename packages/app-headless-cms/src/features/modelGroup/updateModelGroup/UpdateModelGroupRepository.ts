import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ModelGroupsCache } from "~/features/modelGroup/abstractions.js";
import type { ModelGroupDto } from "../listModelGroups/abstractions.js";
import {
    UpdateModelGroupRepository as RepositoryAbstraction,
    UpdateModelGroupGateway
} from "./abstractions.js";

class UpdateModelGroupRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: ModelGroupsCache.Interface,
        private gateway: UpdateModelGroupGateway.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        const { id, ...data } = params;

        let result: ModelGroupDto;
        try {
            result = await this.gateway.execute(id, data);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        this.cache.updateItems(group => (group.id === id ? { ...group, ...result } : group));

        return Result.ok(result);
    }
}

export const UpdateModelGroupRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateModelGroupRepositoryImpl,
    dependencies: [ModelGroupsCache, UpdateModelGroupGateway]
});
