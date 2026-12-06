import { GetEcommerceSettingsGateway as GatewayAbstraction } from "./abstractions/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

const GET_INTEGRATIONS = /* GraphQL */ `
    query GetIntegrationsSettings {
        websiteBuilder {
            getIntegrations {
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

type GetIntegrationsResponse = {
    websiteBuilder: {
        getIntegrations: {
            data: Record<string, any> | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class GetEcommerceSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetIntegrationsResponse>({
                query: GET_INTEGRATIONS
            });

            return response.websiteBuilder.getIntegrations;
        });

        return data || {};
    }
}

export const GetEcommerceSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: GetEcommerceSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
