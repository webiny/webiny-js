import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    GetWebhookSettingsUseCase as UseCaseAbstraction,
    GetWebhookSettingsGateway
} from "./abstractions.js";

class GetWebhookSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: GetWebhookSettingsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const GetWebhookSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetWebhookSettingsUseCaseImpl,
    dependencies: [GetWebhookSettingsGateway]
});
