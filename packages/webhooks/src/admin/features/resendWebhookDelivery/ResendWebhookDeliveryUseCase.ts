import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ResendWebhookDeliveryUseCase as UseCaseAbstraction,
    ResendWebhookDeliveryGateway
} from "./abstractions.js";

class ResendWebhookDeliveryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ResendWebhookDeliveryGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            await this.gateway.execute(id);
            return Result.ok();
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ResendWebhookDeliveryUseCase = UseCaseAbstraction.createImplementation({
    implementation: ResendWebhookDeliveryUseCaseImpl,
    dependencies: [ResendWebhookDeliveryGateway]
});
