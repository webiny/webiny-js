import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CreateWebhookUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateWebhookGateway } from "./abstractions.js";
import { type CreateWebhookInput } from "./abstractions.js";

class CreateWebhookUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: CreateWebhookGateway.Interface) {}

    async execute(input: CreateWebhookInput): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CreateWebhookUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateWebhookUseCaseImpl,
    dependencies: [CreateWebhookGateway]
});
