import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { DeleteWebhookGateway as GatewayAbstraction } from "./abstractions.js";

class DeleteWebhookGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly sdk: WebinySdk.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        const result = await this.sdk.webhooks.deleteWebhook({ id });

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }
    }
}

export const DeleteWebhookGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteWebhookGatewayImpl,
    dependencies: [WebinySdk]
});
