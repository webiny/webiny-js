import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { WebhookSettings } from "~/admin/shared/types.js";
import { GetWebhookSettingsGateway as GatewayAbstraction } from "./abstractions.js";

const GET_WEBHOOK_SETTINGS = /* GraphQL */ `
    query GetWebhookSettings {
        webhooks {
            getSettings {
                data {
                    signingSecret
                    deliveryRetentionDays
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

interface GetWebhookSettingsResponse {
    webhooks: {
        getSettings: GraphQLResponseEnvelope<WebhookSettings>;
    };
}

class GetWebhookSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetWebhookSettingsResponse>({
                query: GET_WEBHOOK_SETTINGS
            });
            return response.webhooks.getSettings;
        });
        return data;
    }
}

export const GetWebhookSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: GetWebhookSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
