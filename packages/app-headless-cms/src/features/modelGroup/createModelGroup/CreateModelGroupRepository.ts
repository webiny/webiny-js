import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ModelGroupsCache } from "~/features/modelGroup/abstractions.js";
import type { ModelGroupDto } from "../listModelGroups/abstractions.js";
import {
    CreateModelGroupRepository as RepositoryAbstraction,
    CreateModelGroupGateway
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
        }

        this.cache.addItems([group]);
        return Result.ok(group);
    }
}

export const CreateModelGroupRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateModelGroupRepositoryImpl,
    dependencies: [ModelGroupsCache, CreateModelGroupGateway]
});
