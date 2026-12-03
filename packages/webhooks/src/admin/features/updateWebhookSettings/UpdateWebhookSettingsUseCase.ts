import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    UpdateWebhookSettingsUseCase as UseCaseAbstraction,
    UpdateWebhookSettingsGateway,
    type UpdateWebhookSettingsInput
} from "./abstractions.js";

class UpdateWebhookSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: UpdateWebhookSettingsGateway.Interface) {}

    async execute(input: UpdateWebhookSettingsInput): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const UpdateWebhookSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateWebhookSettingsUseCaseImpl,
    dependencies: [UpdateWebhookSettingsGateway]
});
