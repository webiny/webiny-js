import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ModelGroupsCache } from "~/features/modelGroup/abstractions.js";
import type { ModelGroupDto } from "../listModelGroups/abstractions.js";
import { UpdateModelGroupRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdateModelGroupGateway } from "./abstractions.js";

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
            return Result.fail(DomainError.from(error));
        }

        this.cache.updateItems(group => (group.id === id ? { ...group, ...result } : group));

        return Result.ok(result);
    }
}

export const UpdateModelGroupRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateModelGroupRepositoryImpl,
    dependencies: [ModelGroupsCache, UpdateModelGroupGateway]
});
