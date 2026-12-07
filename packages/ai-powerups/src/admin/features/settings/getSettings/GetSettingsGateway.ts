import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GetSettingsGateway as GatewayAbstraction } from "./abstractions.js";
import type { IAiPowerUpsSettings } from "~/admin/features/settings/shared/abstractions.js";

const GET_SETTINGS = /* GraphQL */ `
    query GetAiPowerUpsSettings {
        aiPowerUps {
            getSettings
        }
    }
`;

type GetSettingsResponse = {
    aiPowerUps: {
        getSettings: IAiPowerUpsSettings | null;
    };
};

class GetSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        // The query answers with bare JSON, not a `{ data, error }` envelope: a failure comes back
        // as a GraphQL error, which `unwrapGraphQLResponse` turns into a `GatewayError`. Settings
        // that were never saved come back empty.
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetSettingsResponse>({
                query: GET_SETTINGS
            });
            return { data: response.aiPowerUps.getSettings ?? ({} as IAiPowerUpsSettings) };
        });
        return data;
    }
}

export const GetSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: GetSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
