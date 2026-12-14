import { GetFrontendSettingsGateway as GatewayAbstraction } from "./abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { IFrontendSettings } from "~/shared/types.js";

const GET_SETTINGS = /* GraphQL */ `
    query GetFrontendSettings {
        frontend {
            getSettings {
                data {
                    domain
                    starterKits {
                        id
                        label
                        config
                    }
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
    frontend: {
        getSettings: GraphQLResponseEnvelope<IFrontendSettings | null>;
    };
};

class GetFrontendSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetSettingsResponse>({
                query: GET_SETTINGS
            });
            return response.frontend.getSettings;
        });
        return data;
    }
}

export const GetFrontendSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: GetFrontendSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
