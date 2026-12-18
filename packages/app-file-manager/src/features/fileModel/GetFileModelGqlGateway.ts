import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import { GetFileModelGateway as GatewayAbstraction } from "./abstractions.js";

interface GetFileModelResponse {
    fileManager: {
        getFileModel: GraphQLResponseEnvelope<CmsModel | null>;
    };
}

const GET_FILE_MODEL = /* GraphQL */ `
    query GetFileModel {
        fileManager {
            getFileModel {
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

class GetFileModelGqlGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetFileModelResponse>({
                query: GET_FILE_MODEL
            });
            return response.fileManager.getFileModel;
        });
        return data;
    }
}

export const GetFileModelGqlGateway = GatewayAbstraction.createImplementation({
    implementation: GetFileModelGqlGatewayImpl,
    dependencies: [MainGraphQLClient]
});
