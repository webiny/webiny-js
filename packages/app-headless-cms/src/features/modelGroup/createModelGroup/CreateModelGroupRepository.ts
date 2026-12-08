import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ModelGroupsCache } from "~/features/modelGroup/abstractions.js";
import type { ModelGroupDto } from "../listModelGroups/abstractions.js";
import { CreateModelGroupRepository as RepositoryAbstraction } from "./abstractions.js";
import { CreateModelGroupGateway } from "./abstractions.js";

class CreateModelGroupRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: ModelGroupsCache.Interface,
        private gateway: CreateModelGroupGateway.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let group: ModelGroupDto;
        try {
            group = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.addItems([group]);
        return Result.ok(group);
    }
}

export const CreateModelGroupRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateModelGroupRepositoryImpl,
    dependencies: [ModelGroupsCache, CreateModelGroupGateway]
});
