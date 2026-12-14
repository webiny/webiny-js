import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { GetWebhookGateway as GatewayAbstraction } from "./abstractions.js";

class GetWebhookGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly sdk: WebinySdk.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        const result = await this.sdk.webhooks.getWebhook({ id });

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }

        return result.value;
    }
}

export const GetWebhookGateway = GatewayAbstraction.createImplementation({
    implementation: GetWebhookGatewayImpl,
    dependencies: [WebinySdk]
});
