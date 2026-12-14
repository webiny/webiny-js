import { UpdateSettingsGateway as GatewayAbstraction } from "./abstractions/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

const UPDATE_SETTINGS = /* GraphQL */ `
    mutation UpdateWebsiteBuilderSettings($settings: WbSettingsInput!) {
        websiteBuilder {
            updateSettings(data: $settings) {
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

type UpdateSettingsResponse = {
    websiteBuilder: {
        updateSettings: {
            data: boolean | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class UpdateSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(settings: GatewayAbstraction.Params): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateSettingsResponse>({
                query: UPDATE_SETTINGS,
                variables: { settings }
            });

            return response.websiteBuilder.updateSettings;
        });
    }
}

export const UpdateSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
