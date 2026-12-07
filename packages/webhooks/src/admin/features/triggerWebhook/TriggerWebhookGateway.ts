import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { TriggerWebhookGateway as GatewayAbstraction } from "./abstractions.js";

class TriggerWebhookGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly sdk: WebinySdk.Interface) {}

    async execute(id: string, payload: Record<string, unknown>): GatewayAbstraction.Return {
        const result = await this.sdk.webhooks.triggerWebhook({ id, payload });

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }

        return result.value;
    }
}

export const TriggerWebhookGateway = GatewayAbstraction.createImplementation({
    implementation: TriggerWebhookGatewayImpl,
    dependencies: [WebinySdk]
});
