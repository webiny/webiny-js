import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListMenuSummariesGateway } from "./abstractions/index.js";
import { ListMenuSummariesRepository as RepositoryAbstraction } from "./abstractions/index.js";

class ListMenuSummariesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ListMenuSummariesGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute();
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListMenuSummariesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListMenuSummariesRepositoryImpl,
    dependencies: [ListMenuSummariesGateway]
});
