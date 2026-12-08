import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ModelGroupsCache } from "~/features/modelGroup/abstractions.js";
import { ListModelGroupsRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListModelGroupsGateway } from "./abstractions.js";
import { type ModelGroupDto } from "./abstractions.js";

class ListModelGroupsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: ModelGroupsCache.Interface,
        private gateway: ListModelGroupsGateway.Interface
    ) {}

    async execute(): RepositoryAbstraction.Return {
        if (this.cache.hasItems()) {
            return Result.ok(this.cache.getItems());
        }

        let items: ModelGroupDto[];
        try {
            items = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.clear();
        this.cache.addItems(items);

        return Result.ok(this.cache.getItems());
    }
}

export const ListModelGroupsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListModelGroupsRepositoryImpl,
    dependencies: [ModelGroupsCache, ListModelGroupsGateway]
});
