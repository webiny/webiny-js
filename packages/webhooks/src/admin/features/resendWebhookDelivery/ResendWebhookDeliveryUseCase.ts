import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ResendWebhookDeliveryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ResendWebhookDeliveryGateway } from "./abstractions.js";

class ResendWebhookDeliveryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ResendWebhookDeliveryGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            await this.gateway.execute(id);
            return Result.ok();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ResendWebhookDeliveryUseCase = UseCaseAbstraction.createImplementation({
    implementation: ResendWebhookDeliveryUseCaseImpl,
    dependencies: [ResendWebhookDeliveryGateway]
});
