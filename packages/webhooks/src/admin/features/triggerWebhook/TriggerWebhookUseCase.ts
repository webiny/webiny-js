import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { TriggerWebhookUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TriggerWebhookGateway } from "./abstractions.js";

class TriggerWebhookUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: TriggerWebhookGateway.Interface) {}

    async execute(id: string, payload: Record<string, unknown>): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(id, payload));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const TriggerWebhookUseCase = UseCaseAbstraction.createImplementation({
    implementation: TriggerWebhookUseCaseImpl,
    dependencies: [TriggerWebhookGateway]
});
