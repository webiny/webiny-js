import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UpdateWebhookSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateWebhookSettingsGateway } from "./abstractions.js";
import { type UpdateWebhookSettingsInput } from "./abstractions.js";

class UpdateWebhookSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: UpdateWebhookSettingsGateway.Interface) {}

    async execute(input: UpdateWebhookSettingsInput): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UpdateWebhookSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateWebhookSettingsUseCaseImpl,
    dependencies: [UpdateWebhookSettingsGateway]
});
