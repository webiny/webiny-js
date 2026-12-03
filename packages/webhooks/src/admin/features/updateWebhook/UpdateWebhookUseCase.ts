import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    UpdateWebhookUseCase as UseCaseAbstraction,
    UpdateWebhookGateway,
    type UpdateWebhookInput
} from "./abstractions.js";

class UpdateWebhookUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: UpdateWebhookGateway.Interface) {}

    async execute(id: string, input: UpdateWebhookInput): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(id, input));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const UpdateWebhookUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateWebhookUseCaseImpl,
    dependencies: [UpdateWebhookGateway]
});
