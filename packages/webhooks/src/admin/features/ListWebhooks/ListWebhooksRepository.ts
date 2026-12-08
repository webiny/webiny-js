import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListWebhooksGateway } from "./abstractions.js";
import { ListWebhooksRepository as RepositoryAbstraction } from "./abstractions.js";
import { type IListWebhooksInput } from "./abstractions.js";

class ListWebhooksRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ListWebhooksGateway.Interface) {}

    async execute(input: IListWebhooksInput): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListWebhooksRepository = RepositoryAbstraction.createImplementation({
    implementation: ListWebhooksRepositoryImpl,
    dependencies: [ListWebhooksGateway]
});
