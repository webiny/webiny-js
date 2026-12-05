import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ListWebhooksGateway,
    ListWebhooksRepository as RepositoryAbstraction,
    type IListWebhooksInput
} from "./abstractions.js";

class ListWebhooksRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ListWebhooksGateway.Interface) {}

    async execute(input: IListWebhooksInput): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListWebhooksRepository = RepositoryAbstraction.createImplementation({
    implementation: ListWebhooksRepositoryImpl,
    dependencies: [ListWebhooksGateway]
});
