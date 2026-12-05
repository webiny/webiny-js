import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    TriggerWebhookUseCase as UseCaseAbstraction,
    TriggerWebhookGateway
} from "./abstractions.js";

class TriggerWebhookUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: TriggerWebhookGateway.Interface) {}

    async execute(id: string, payload: Record<string, unknown>): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(id, payload));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const TriggerWebhookUseCase = UseCaseAbstraction.createImplementation({
    implementation: TriggerWebhookUseCaseImpl,
    dependencies: [TriggerWebhookGateway]
});
