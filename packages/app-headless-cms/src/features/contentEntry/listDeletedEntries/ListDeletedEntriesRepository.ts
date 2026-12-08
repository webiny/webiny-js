import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListDeletedEntriesRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListDeletedEntriesGateway } from "./abstractions.js";

class ListDeletedEntriesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: ListDeletedEntriesGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListDeletedEntriesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListDeletedEntriesRepositoryImpl,
    dependencies: [ListDeletedEntriesGateway]
});
