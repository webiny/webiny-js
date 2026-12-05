import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ListDeletedEntriesRepository as RepositoryAbstraction,
    ListDeletedEntriesGateway
} from "./abstractions.js";

class ListDeletedEntriesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: ListDeletedEntriesGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListDeletedEntriesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListDeletedEntriesRepositoryImpl,
    dependencies: [ListDeletedEntriesGateway]
});
