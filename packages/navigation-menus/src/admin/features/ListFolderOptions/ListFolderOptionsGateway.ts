import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderDto } from "~/admin/domain/FolderDto.js";
import { ListFolderOptionsGateway as GatewayAbstraction } from "./abstractions/index.js";

const LIST_FOLDERS = /* GraphQL */ `
    query NavigationMenusListFolders($type: String!, $limit: Int!) {
        aco {
            listFolders(where: { type: $type }, limit: $limit) {
                data {
                    id
                    title
                    parentId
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

// One read with the `aco.listFolders` maximum: the folder pickers have no paging.
const LIMIT = 10000;

interface ListFoldersEnvelope {
    data: FolderDto[] | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface ListFoldersAco {
    listFolders: ListFoldersEnvelope;
}

interface ListFoldersResponse {
    aco: ListFoldersAco;
}

interface ListFoldersVariables {
    type: string;
    limit: number;
}

class ListFolderOptionsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(type: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListFoldersResponse, ListFoldersVariables>({
                query: LIST_FOLDERS,
                variables: { type, limit: LIMIT }
            });
            return response.aco.listFolders;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not load the folders." });
        }

        return data;
    }
}

export const ListFolderOptionsGateway = GatewayAbstraction.createImplementation({
    implementation: ListFolderOptionsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
