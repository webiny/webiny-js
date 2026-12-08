import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GroupNotFoundError } from "~/domain/contentModelGroup/errors.js";
import { ModelGroupsCache } from "~/features/modelGroup/abstractions.js";
import type { ModelGroupDto } from "../listModelGroups/abstractions.js";
import { GetModelGroupRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetModelGroupGateway } from "./abstractions.js";

class GetModelGroupRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: ModelGroupsCache.Interface,
        private gateway: GetModelGroupGateway.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        let result: ModelGroupDto | null;
        try {
            result = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!result) {
            return Result.fail(new GroupNotFoundError(id));
        }

        const existing = this.cache.getItem(item => item.id === id);
        const group = existing ? { ...existing, ...result } : result;

        if (existing) {
            this.cache.updateItems(item => (item.id === id ? group : item));
        } else {
            this.cache.addItems([group]);
        }

        return Result.ok(group);
    }
}

export const GetModelGroupRepository = RepositoryAbstraction.createImplementation({
    implementation: GetModelGroupRepositoryImpl,
    dependencies: [ModelGroupsCache, GetModelGroupGateway]
});
