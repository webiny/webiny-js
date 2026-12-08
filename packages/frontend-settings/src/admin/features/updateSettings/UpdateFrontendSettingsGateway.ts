import { UpdateFrontendSettingsGateway as GatewayAbstraction } from "./abstractions.js";
import { type FrontendSettingsInput } from "./abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";

const UPDATE_SETTINGS = /* GraphQL */ `
    mutation UpdateFrontendSettings($data: FrontendSettingsInput!) {
        frontend {
            updateSettings(data: $data) {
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
        updateSettings: GraphQLResponseEnvelope<boolean | null>;
    };
};

class UpdateFrontendSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(data: FrontendSettingsInput): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateSettingsResponse>({
                query: UPDATE_SETTINGS,
                variables: { data }
            });
            return response.frontend.updateSettings;
        });

        return true;
    }
}

export const UpdateFrontendSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateFrontendSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
