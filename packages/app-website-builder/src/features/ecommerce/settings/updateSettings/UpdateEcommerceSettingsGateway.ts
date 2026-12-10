import { UpdateEcommerceSettingsGateway as GatewayAbstraction } from "./abstractions/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

const UPDATE_INTEGRATIONS = /* GraphQL */ `
    mutation UpdateWebsiteBuilderSettings($settings: JSON!) {
        websiteBuilder {
            updateIntegrations(data: $settings) {
                data
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

type UpdateIntegrationsResponse = {
    websiteBuilder: {
        updateIntegrations: {
            data: boolean | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class UpdateEcommerceSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(settings: GatewayAbstraction.Params): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateIntegrationsResponse>({
                query: UPDATE_INTEGRATIONS,
                variables: { settings }
            });

            return response.websiteBuilder.updateIntegrations;
        });
    }
}

export const UpdateEcommerceSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateEcommerceSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
