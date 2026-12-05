import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WebhookNotFoundError } from "~/admin/domain/errors.js";
import type { Webhook } from "~/admin/shared/types.js";
import { GetWebhookUseCase as UseCaseAbstraction, GetWebhookGateway } from "./abstractions.js";

class GetWebhookUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: GetWebhookGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        let value: Webhook | null;
        try {
            value = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        if (!value) {
            return Result.fail(new WebhookNotFoundError(id));
        }

        return Result.ok(value);
    }
}

export const GetWebhookUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetWebhookUseCaseImpl,
    dependencies: [GetWebhookGateway]
});
