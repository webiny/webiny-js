import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { ListWebhookDeliveriesGateway as GatewayAbstraction } from "./abstractions.js";
import { type ListWebhookDeliveriesParams } from "./abstractions.js";

class ListWebhookDeliveriesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly sdk: WebinySdk.Interface) {}

    async execute(params: ListWebhookDeliveriesParams): GatewayAbstraction.Return {
        const result = await this.sdk.webhooks.listWebhookDeliveries({
            where: params.where,
            limit: params.limit,
            after: params.after
        });

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }

        return { data: result.value.data, meta: result.value.meta };
    }
}

export const ListWebhookDeliveriesGateway = GatewayAbstraction.createImplementation({
    implementation: ListWebhookDeliveriesGatewayImpl,
    dependencies: [WebinySdk]
});
