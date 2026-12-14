import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import { FolderModelProvider } from "~/features/folders/abstractions.js";
import type { FolderGatewayDto } from "./abstractions.js";
import { CreateFolderGateway as GatewayAbstraction } from "./abstractions.js";
import type { AcoError } from "~/types.js";

export interface CreateFolderResponse {
    aco: {
        createFolder: {
            data: FolderDto | null;
            error: AcoError | null;
        };
    };
}

export interface CreateFolderVariables {
    data: Omit<
        FolderDto,
        | "id"
        | "path"
        | "createdOn"
        | "createdBy"
        | "savedOn"
        | "savedBy"
        | "modifiedOn"
        | "modifiedBy"
        | "hasNonInheritedPermissions"
        | "canManageContent"
        | "canManagePermissions"
        | "canManageStructure"
    >;
}

export const CREATE_FOLDER = (FOLDER_FIELDS: string) => /* GraphQL */ `
    mutation CreateFolder($data: FolderCreateInput!) {
        aco {
            createFolder(data: $data) {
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

class CreateFolderGqlGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: MainGraphQLClient.Interface,
        private folderModelProvider: FolderModelProvider.Interface
    ) {}

    async execute(folder: FolderGatewayDto): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const fields = await this.folderModelProvider.getGraphQLSelection();

            const response = await this.client.execute<CreateFolderResponse, CreateFolderVariables>(
                {
                    query: CREATE_FOLDER(fields),
                    variables: {
                        data: {
                            ...folder
                        }
                    }
                }
            );

            return response.aco.createFolder;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not create folder." });
        }

        return data;
    }
}

export const CreateFolderGqlGateway = GatewayAbstraction.createImplementation({
    implementation: CreateFolderGqlGatewayImpl,
    dependencies: [MainGraphQLClient, FolderModelProvider]
});
