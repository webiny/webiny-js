import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { ErrorResponse, Response } from "@webiny/api-graphql";
import { OpenFileUploadRequestUseCase } from "~/api/features/fileUpload/abstractions.js";
import { CompleteFileUploadRequestUseCase } from "~/api/features/fileUpload/abstractions.js";

interface IdArgs {
    id: string;
}

interface CompleteArgs {
    id: string;
    fileId: string;
}

/**
 * What Admin's upload page uses, on `/graphql`, as the person an agent asked for a file: read the
 * request, then answer it with the file they uploaded.
 */
class McpSchemaImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("mcp-server/McpSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type McpError {
                code: String
                message: String
                data: JSON
            }

            type McpFileUploadRequest {
                id: ID!
                clientName: String!
                tenant: ID!
                name: String
                folderId: ID
                note: String
                # pending, uploaded or expired.
                status: String!
                fileId: ID
                expiresAt: String!
            }

            type McpFileUploadRequestResponse {
                data: McpFileUploadRequest
                error: McpError
            }

            type McpQuery {
                getFileUploadRequest(id: ID!): McpFileUploadRequestResponse!
            }

            type McpMutation {
                completeFileUploadRequest(id: ID!, fileId: ID!): McpFileUploadRequestResponse!
            }

            extend type Query {
                mcp: McpQuery!
            }

            extend type Mutation {
                mcp: McpMutation!
            }
        `);

        builder.addResolver({
            path: "Query.mcp",
            dependencies: [],
            resolver: () => () => ({})
        });

        builder.addResolver({
            path: "Mutation.mcp",
            dependencies: [],
            resolver: () => () => ({})
        });

        builder.addResolver<IdArgs>({
            path: "McpQuery.getFileUploadRequest",
            dependencies: [OpenFileUploadRequestUseCase],
            resolver: (useCase: OpenFileUploadRequestUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await useCase.execute(args.id);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<CompleteArgs>({
            path: "McpMutation.completeFileUploadRequest",
            dependencies: [CompleteFileUploadRequestUseCase],
            resolver: (useCase: CompleteFileUploadRequestUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await useCase.execute(args.id, args.fileId);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        return builder;
    }
}

export const McpSchema = GraphQLSchemaFactory.createImplementation({
    implementation: McpSchemaImpl,
    dependencies: []
});
