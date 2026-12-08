import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { BulkActionRepository as RepositoryAbstraction } from "./abstractions.js";
import { BulkActionGateway } from "./abstractions.js";

class BulkActionRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: BulkActionGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const BulkActionRepository = RepositoryAbstraction.createImplementation({
    implementation: BulkActionRepositoryImpl,
    dependencies: [BulkActionGateway]
});
