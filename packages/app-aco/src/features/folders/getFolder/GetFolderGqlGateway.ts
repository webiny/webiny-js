import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import { FolderModelProvider } from "~/features/folders/abstractions.js";
import { GetFolderGateway as GatewayAbstraction } from "./abstractions.js";
import type { AcoError } from "~/types.js";

export interface GetFolderResponse {
    aco: {
        getFolder:
            | {
                  data: FolderDto;
                  error: null;
              }
            | {
                  data: null;
                  error: AcoError;
              };
    };
}

export interface GetFolderQueryVariables {
    id: string;
}

export const GET_FOLDER = (FOLDER_FIELDS: string) => /* GraphQL */ `
    query GetFolder($id: ID!) {
        aco {
            getFolder(id: $id) {
                data ${FOLDER_FIELDS}
                error {
                    code
                    data
                    message
                }
            }
        }
    }
`;

class GetFolderGqlGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: MainGraphQLClient.Interface,
        private folderModelProvider: FolderModelProvider.Interface
    ) {}

    async execute(id: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const fields = await this.folderModelProvider.getGraphQLSelection();

            const response = await this.client.execute<GetFolderResponse, GetFolderQueryVariables>({
                query: GET_FOLDER(fields),
                variables: { id }
            });

            return response.aco.getFolder;
        });
        return data;
    }
}

export const GetFolderGqlGateway = GatewayAbstraction.createImplementation({
    implementation: GetFolderGqlGatewayImpl,
    dependencies: [MainGraphQLClient, FolderModelProvider]
});
