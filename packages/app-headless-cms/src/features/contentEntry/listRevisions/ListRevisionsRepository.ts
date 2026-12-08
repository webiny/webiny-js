import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListRevisionsRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListRevisionsGateway } from "./abstractions.js";

class ListRevisionsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: ListRevisionsGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListRevisionsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListRevisionsRepositoryImpl,
    dependencies: [ListRevisionsGateway]
});
