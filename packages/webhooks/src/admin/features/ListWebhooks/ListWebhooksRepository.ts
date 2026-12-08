import { ListWebhooksGateway } from "./abstractions.js";
import { ListWebhooksRepository as RepositoryAbstraction } from "./abstractions.js";
import { type IListWebhooksInput } from "./abstractions.js";
import { type IListWebhooksOutput } from "./abstractions.js";

class ListWebhooksRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ListWebhooksGateway.Interface) {}

    async execute(input: IListWebhooksInput): Promise<IListWebhooksOutput> {
        return this.gateway.execute(input);
    }
}

export const ListWebhooksRepository = RepositoryAbstraction.createImplementation({
    implementation: ListWebhooksRepositoryImpl,
    dependencies: [ListWebhooksGateway]
});
