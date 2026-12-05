import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    CreateWebhookUseCase as UseCaseAbstraction,
    CreateWebhookGateway,
    type CreateWebhookInput
} from "./abstractions.js";

class CreateWebhookUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: CreateWebhookGateway.Interface) {}

    async execute(input: CreateWebhookInput): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const CreateWebhookUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateWebhookUseCaseImpl,
    dependencies: [CreateWebhookGateway]
});
