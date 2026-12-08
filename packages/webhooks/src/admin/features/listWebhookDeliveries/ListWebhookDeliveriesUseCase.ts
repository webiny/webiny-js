import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListWebhookDeliveriesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListWebhookDeliveriesGateway } from "./abstractions.js";
import { type ListWebhookDeliveriesParams } from "./abstractions.js";

class ListWebhookDeliveriesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ListWebhookDeliveriesGateway.Interface) {}

    async execute(params: ListWebhookDeliveriesParams): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListWebhookDeliveriesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListWebhookDeliveriesUseCaseImpl,
    dependencies: [ListWebhookDeliveriesGateway]
});
