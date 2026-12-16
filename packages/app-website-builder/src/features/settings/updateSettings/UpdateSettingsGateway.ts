import { UpdateSettingsGateway as GatewayAbstraction } from "./abstractions/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

/*
 * The preview domain lives in the shared frontend settings, where `GetSettingsGateway` already reads
 * it. Website Builder's own `updateSettings` mutation no longer exists in the API, so saving through it
 * failed and a wrong preview domain couldn't be corrected from the settings screen.
 */
const UPDATE_SETTINGS = /* GraphQL */ `
    mutation UpdateWebsiteBuilderSettings($settings: FrontendSettingsInput!) {
        frontend {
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
    frontend: {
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
                variables: { settings: { domain: settings.previewDomain } }
            });

            return response.frontend.updateSettings;
        });
    }
}

export const UpdateSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
