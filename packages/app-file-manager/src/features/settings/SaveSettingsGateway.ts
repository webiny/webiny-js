import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { FmSettings } from "../shared/types.js";
import type { FmSettingsInput } from "../shared/types.js";
import { SaveSettingsGateway as GatewayAbstraction } from "./abstractions.js";

const UPDATE_SETTINGS = /* GraphQL */ `
    mutation UpdateFileManagerSettings($data: FmSettingsInput) {
        fileManager {
            updateSettings(data: $data) {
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

interface UpdateSettingsResponse {
    fileManager: {
        updateSettings: GraphQLResponseEnvelope<FmSettings | null>;
    };
}

class SaveSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(data: FmSettingsInput): GatewayAbstraction.Return {
        const { data: settings } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateSettingsResponse>({
                query: UPDATE_SETTINGS,
                variables: {
                    data: {
                        uploadMinFileSize: parseFloat(data.uploadMinFileSize),
                        uploadMaxFileSize: parseFloat(data.uploadMaxFileSize),
                        srcPrefix: data.srcPrefix
                    }
                }
            });
            return response.fileManager.updateSettings;
        });
        return settings;
    }
}

export const SaveSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: SaveSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
