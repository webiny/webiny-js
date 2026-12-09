import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { FileUploadRequestDto } from "~/admin/domain/types.js";
import { FileUploadRequestGateway as GatewayAbstraction } from "./abstractions.js";

const REQUEST_FIELDS = /* GraphQL */ `
    data {
        id
        clientName
        tenant
        name
        folderId
        note
        status
        fileId
        expiresAt
    }
    error {
        code
        message
        data
    }
`;

const GET_FILE_UPLOAD_REQUEST = /* GraphQL */ `
    query McpGetFileUploadRequest($id: ID!) {
        mcp {
            getFileUploadRequest(id: $id) {
                ${REQUEST_FIELDS}
            }
        }
    }
`;

const COMPLETE_FILE_UPLOAD_REQUEST = /* GraphQL */ `
    mutation McpCompleteFileUploadRequest($id: ID!, $fileId: ID!) {
        mcp {
            completeFileUploadRequest(id: $id, fileId: $fileId) {
                ${REQUEST_FIELDS}
            }
        }
    }
`;

interface GetResponse {
    mcp: {
        getFileUploadRequest: GraphQLResponseEnvelope<FileUploadRequestDto | null>;
    };
}

interface CompleteResponse {
    mcp: {
        completeFileUploadRequest: GraphQLResponseEnvelope<FileUploadRequestDto>;
    };
}

class FileUploadRequestGraphQLGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async get(id: string): Promise<FileUploadRequestDto | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetResponse>({
                query: GET_FILE_UPLOAD_REQUEST,
                variables: { id }
            });
            return response.mcp.getFileUploadRequest;
        });
        return data;
    }

    async complete(id: string, fileId: string): Promise<FileUploadRequestDto> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CompleteResponse>({
                query: COMPLETE_FILE_UPLOAD_REQUEST,
                variables: { id, fileId }
            });
            return response.mcp.completeFileUploadRequest;
        });
        return data;
    }
}

export const FileUploadRequestGraphQLGateway = GatewayAbstraction.createImplementation({
    implementation: FileUploadRequestGraphQLGatewayImpl,
    dependencies: [MainGraphQLClient]
});
