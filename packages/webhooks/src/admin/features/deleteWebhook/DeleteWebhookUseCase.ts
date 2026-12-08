import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DeleteWebhookUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteWebhookGateway } from "./abstractions.js";

class DeleteWebhookUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: DeleteWebhookGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            await this.gateway.execute(id);
            return Result.ok();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DeleteWebhookUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteWebhookUseCaseImpl,
    dependencies: [DeleteWebhookGateway]
});
