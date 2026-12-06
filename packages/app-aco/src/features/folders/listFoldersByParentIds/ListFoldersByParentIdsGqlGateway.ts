import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import { RootFolder } from "~/domain/folder/RootFolder.js";
import { FolderModelProvider } from "~/features/folders/abstractions.js";
import { ListFoldersByParentIdsGateway as GatewayAbstraction } from "./abstractions.js";
import type { AcoError } from "~/types.js";

export interface ListFoldersByParentIdsResponse {
    aco: {
        listFolders: {
            data: FolderDto[] | null;
            error: AcoError | null;
        };
    };
}

export interface ListFoldersByParentIdsQueryVariables {
    type: string;
    parentIds_in: string[];
    limit: number;
    sort?: Record<string, any>;
    after?: string | null;
}

export const LIST_FOLDERS_BY_PARENT_IDS = (FOLDER_FIELDS: string) => /* GraphQL */ `
    query ListFoldersByParentIds($type: String!, $parentIds_in: [ID!]!, $limit: Int!) {
        aco {
            listFolders(where: { type: $type, parentId_in: $parentIds_in }, limit: $limit) {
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

class ListFoldersByParentIdsGqlGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: MainGraphQLClient.Interface,
        private folderModelProvider: FolderModelProvider.Interface
    ) {}

    async execute(type: string, parentIds: string[]): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const fields = await this.folderModelProvider.getGraphQLSelection();

            const response = await this.client.execute<
                ListFoldersByParentIdsResponse,
                ListFoldersByParentIdsQueryVariables
            >({
                query: LIST_FOLDERS_BY_PARENT_IDS(fields),
                variables: {
                    type,
                    parentIds_in: parentIds,
                    limit: 10000
                }
            });

            return response.aco.listFolders;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not fetch folders." });
        }

        return [RootFolder.create(), ...data];
    }
}

export const ListFoldersByParentIdsGqlGateway = GatewayAbstraction.createImplementation({
    implementation: ListFoldersByParentIdsGqlGatewayImpl,
    dependencies: [MainGraphQLClient, FolderModelProvider]
});
