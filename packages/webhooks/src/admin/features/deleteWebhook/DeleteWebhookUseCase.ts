import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    DeleteWebhookUseCase as UseCaseAbstraction,
    DeleteWebhookGateway
} from "./abstractions.js";

class DeleteWebhookUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: DeleteWebhookGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            await this.gateway.execute(id);
            return Result.ok();
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const DeleteWebhookUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteWebhookUseCaseImpl,
    dependencies: [DeleteWebhookGateway]
});
