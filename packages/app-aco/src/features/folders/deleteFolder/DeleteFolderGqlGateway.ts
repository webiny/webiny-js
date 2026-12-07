import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { DeleteFolderGateway as GatewayAbstraction } from "./abstractions.js";
import type { AcoError } from "~/types.js";

export interface DeleteFolderVariables {
    id: string;
}

export interface DeleteFolderResponse {
    aco: {
        deleteFolder: {
            data: boolean;
            error: AcoError | null;
        };
    };
}

export const DELETE_FOLDER = /* GraphQL */ `
    mutation DeleteFolder($id: ID!) {
        aco {
            deleteFolder(id: $id) {
                data
                error {
                    code
                    data
                    message
                }
            }
        }
    }
`;

class DeleteFolderGqlGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        const { data: deleted } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteFolderResponse, DeleteFolderVariables>(
                {
                    query: DELETE_FOLDER,
                    variables: {
                        id
                    }
                }
            );

            return response.aco.deleteFolder;
        });

        if (!deleted) {
            throw new GatewayError({ message: "Could not delete folder." });
        }
    }
}

export const DeleteFolderGqlGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteFolderGqlGatewayImpl,
    dependencies: [MainGraphQLClient]
});
