import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    BulkActionRepository as RepositoryAbstraction,
    BulkActionGateway
} from "./abstractions.js";

class BulkActionRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: BulkActionGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const BulkActionRepository = RepositoryAbstraction.createImplementation({
    implementation: BulkActionRepositoryImpl,
    dependencies: [BulkActionGateway]
});
