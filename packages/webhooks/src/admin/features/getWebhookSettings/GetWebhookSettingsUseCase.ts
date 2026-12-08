import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetWebhookSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetWebhookSettingsGateway } from "./abstractions.js";

class GetWebhookSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: GetWebhookSettingsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GetWebhookSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetWebhookSettingsUseCaseImpl,
    dependencies: [GetWebhookSettingsGateway]
});
