import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    ListMenuSummariesGateway,
    ListMenuSummariesRepository as RepositoryAbstraction
} from "./abstractions.js";

class ListMenuSummariesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ListMenuSummariesGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListMenuSummariesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListMenuSummariesRepositoryImpl,
    dependencies: [ListMenuSummariesGateway]
});
