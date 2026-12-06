import { GetSettingsGateway as GatewayAbstraction } from "./abstractions/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

const GET_SETTINGS = /* GraphQL */ `
    query GetWebsiteBuilderSettings {
        websiteBuilder {
            getSettings {
                data {
                    domain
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

type GetSettingsResponse = {
    websiteBuilder: {
        getSettings: {
            data: { domain: string } | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class GetSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetSettingsResponse>({
                query: GET_SETTINGS
            });

            return response.websiteBuilder.getSettings;
        });

        if (!data) {
            return undefined;
        }

        return { previewDomain: data.domain };
    }
}

export const GetSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: GetSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
