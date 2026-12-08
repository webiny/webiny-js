import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { WebhookSettings } from "~/admin/shared/types.js";
import { UpdateWebhookSettingsGateway as GatewayAbstraction } from "./abstractions.js";
import { type UpdateWebhookSettingsInput } from "./abstractions.js";

const UPDATE_WEBHOOK_SETTINGS = /* GraphQL */ `
    mutation UpdateWebhookSettings($input: UpdateWebhookSettingsInput!) {
        webhooks {
            updateSettings(input: $input) {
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

interface UpdateWebhookSettingsResponse {
    webhooks: {
        updateSettings: GraphQLResponseEnvelope<WebhookSettings>;
    };
}

class UpdateWebhookSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(input: UpdateWebhookSettingsInput): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateWebhookSettingsResponse>({
                query: UPDATE_WEBHOOK_SETTINGS,
                variables: { input }
            });
            return response.webhooks.updateSettings;
        });
        return data;
    }
}

export const UpdateWebhookSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateWebhookSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
