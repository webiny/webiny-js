import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { FmSettings } from "../shared/types.js";
import { GetSettingsGateway as GatewayAbstraction } from "./abstractions.js";

const GET_SETTINGS = /* GraphQL */ `
    query GetFileManagerSettings {
        fileManager {
            getSettings {
                data {
                    srcPrefix
                    defaultSrcPrefix
                    uploadMinFileSize
                    uploadMaxFileSize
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

interface GetSettingsResponse {
    fileManager: {
        getSettings: GraphQLResponseEnvelope<FmSettings | null>;
    };
}

class GetSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetSettingsResponse>({
                query: GET_SETTINGS
            });
            return response.fileManager.getSettings;
        });
        return data;
    }
}

export const GetSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: GetSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
