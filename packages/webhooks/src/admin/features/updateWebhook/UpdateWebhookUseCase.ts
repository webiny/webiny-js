import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UpdateWebhookUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateWebhookGateway } from "./abstractions.js";
import { type UpdateWebhookInput } from "./abstractions.js";

class UpdateWebhookUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: UpdateWebhookGateway.Interface) {}

    async execute(id: string, input: UpdateWebhookInput): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(id, input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UpdateWebhookUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateWebhookUseCaseImpl,
    dependencies: [UpdateWebhookGateway]
});
