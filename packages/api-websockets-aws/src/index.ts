import { createFeature } from "@webiny/feature/api";
import { AwsWebsocketsTransport } from "~/transport/AwsWebsocketsTransport.js";
import { WebSocketLambdaHandler } from "~/WebSocketLambdaHandler.js";
import { ListConnectionsWithAgeLimit } from "~/ListConnectionsWithAgeLimit.js";

export { AwsWebsocketsTransport } from "~/transport/AwsWebsocketsTransport.js";
export { WebSocketTenantSource } from "~/WebSocketTenantSource.js";
// The DynamoDB connection registry is at `@webiny/api-websockets-aws/ddb/index.js`, so loading the
// transport loads no DynamoDB code.

export const WebsocketsAwsFeature = createFeature({
    name: "WebsocketsAws",
    register(container) {
        container.register(WebSocketLambdaHandler);
        container.register(AwsWebsocketsTransport);
        container.registerDecorator(ListConnectionsWithAgeLimit);
    }
});

/** @deprecated use WebsocketsAwsFeature.register(container) */
export const createAwsWebsockets = () => {
    console.warn(
        "[api-websockets-aws] createAwsWebsockets() is deprecated. Use WebsocketsAwsFeature.register(container) instead."
    );
    return [];
};
