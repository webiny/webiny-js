import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { UpdateSettingsGateway as GatewayAbstraction } from "./abstractions.js";
import type { IAiPowerUpsSettings } from "~/admin/features/settings/shared/abstractions.js";

const UPDATE_SETTINGS = /* GraphQL */ `
    mutation UpdateAiPowerUpsSettings($input: JSON!) {
        aiPowerUps {
            updateSettings(input: $input) {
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
    aiPowerUps: {
        updateSettings: GraphQLResponseEnvelope<IAiPowerUpsSettings | null>;
    };
};

class UpdateSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(data: IAiPowerUpsSettings): GatewayAbstraction.Return {
        const { data: settings } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateSettingsResponse>({
                query: UPDATE_SETTINGS,
                variables: { input: data }
            });
            return response.aiPowerUps.updateSettings;
        });

        return settings ?? ({} as IAiPowerUpsSettings);
    }
}

export const UpdateSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
