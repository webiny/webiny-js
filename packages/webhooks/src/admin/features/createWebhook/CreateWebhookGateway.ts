import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { CreateWebhookGateway as GatewayAbstraction } from "./abstractions.js";
import { type CreateWebhookInput } from "./abstractions.js";

class CreateWebhookGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly sdk: WebinySdk.Interface) {}

    async execute(input: CreateWebhookInput): GatewayAbstraction.Return {
        const result = await this.sdk.webhooks.createWebhook(input);

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }

        return result.value;
    }
}

export const CreateWebhookGateway = GatewayAbstraction.createImplementation({
    implementation: CreateWebhookGatewayImpl,
    dependencies: [WebinySdk]
});
