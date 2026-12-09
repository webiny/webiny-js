import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { ListAvailableEventsGateway as GatewayAbstraction } from "./abstractions.js";

class ListAvailableEventsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly sdk: WebinySdk.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const result = await this.sdk.webhooks.listAvailableWebhookEvents();

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }

        return result.value;
    }
}

export const ListAvailableEventsGateway = GatewayAbstraction.createImplementation({
    implementation: ListAvailableEventsGatewayImpl,
    dependencies: [WebinySdk]
});
