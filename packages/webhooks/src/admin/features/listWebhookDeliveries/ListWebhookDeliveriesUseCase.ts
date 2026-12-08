import { ListWebhookDeliveriesGateway } from "./abstractions.js";
import { ListWebhookDeliveriesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { type ListWebhookDeliveriesParams } from "./abstractions.js";
import { type ListWebhookDeliveriesResult } from "./abstractions.js";

class ListWebhookDeliveriesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ListWebhookDeliveriesGateway.Interface) {}

    async execute(params: ListWebhookDeliveriesParams): Promise<ListWebhookDeliveriesResult> {
        return this.gateway.execute(params);
    }
}

export const ListWebhookDeliveriesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListWebhookDeliveriesUseCaseImpl,
    dependencies: [ListWebhookDeliveriesGateway]
});
