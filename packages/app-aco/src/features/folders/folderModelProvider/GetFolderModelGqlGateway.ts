import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetFolderModelGateway as GatewayAbstraction } from "./abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import type { AcoError } from "~/types.js";

export interface GetFolderModelResponse {
    aco: {
        getFolderModel: {
            data: CmsModel | null;
            error: AcoError | null;
        };
    };
}

export const GET_FOLDER_MODEL = /* GraphQL */ `
    query GetFolderModel {
        aco {
            getFolderModel {
                data
                error {
                    code
                    message
                    data
                    stack
                }
            }
        }
    }
`;

class GetFolderModelGqlGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetFolderModelResponse>({
                query: GET_FOLDER_MODEL
            });

            return response.aco.getFolderModel;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not fetch folder model." });
        }

        return data;
    }
}

export const GetFolderModelGqlGateway = GatewayAbstraction.createImplementation({
    implementation: GetFolderModelGqlGatewayImpl,
    dependencies: [MainGraphQLClient]
});
