import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ListRevisionsRepository as RepositoryAbstraction,
    ListRevisionsGateway
} from "./abstractions.js";

class ListRevisionsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: ListRevisionsGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListRevisionsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListRevisionsRepositoryImpl,
    dependencies: [ListRevisionsGateway]
});
