import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { UpdateWebhookGateway as GatewayAbstraction } from "./abstractions.js";
import { type UpdateWebhookInput } from "./abstractions.js";

class UpdateWebhookGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly sdk: WebinySdk.Interface) {}

    async execute(id: string, input: UpdateWebhookInput): GatewayAbstraction.Return {
        const result = await this.sdk.webhooks.updateWebhook({ id, ...input });

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }

        return result.value;
    }
}

export const UpdateWebhookGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateWebhookGatewayImpl,
    dependencies: [WebinySdk]
});
