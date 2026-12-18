import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { CoreGraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { GraphQLSchemaBuilder } from "@webiny/api-graphql/features/GraphQLSchemaBuilder/abstractions.js";
import { ErrorResponse } from "@webiny/api-graphql/responses.js";
import { Response } from "@webiny/api-graphql/responses.js";
import { GetUserUploadPayloadUseCase } from "~/features/userUpload/GetUserUploadPayload/index.js";

const TYPE_DEFS = /* GraphQL */ `
    input FmUserUploadInput {
        # A registered upload purpose, such as "avatar".
        purpose: String!
        name: String!
        type: String
        size: Long!
    }

    type FmUserUploadFile {
        id: ID!
        name: String!
        type: String!
        size: Long!
        key: String!
        # Where a permanent file is delivered once uploaded. Null for a temporary one.
        url: String
    }

    type FmUserUploadPayload {
        # Where and how to send the file: the same shape as getPreSignedPostPayload's.
        data: JSON!
        file: FmUserUploadFile!
    }

    type FmUserUploadPayloadResponse {
        data: FmUserUploadPayload
        error: FmError
    }

    extend type FmQuery {
        # Upload a file for a purpose without File Manager, into the caller's own folder.
        getUserUploadPayload(data: FmUserUploadInput!): FmUserUploadPayloadResponse
    }
`;

class UserUploadGraphQLSchemaImpl implements CoreGraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("api-file-manager/UserUploadGraphQLSchema");

    public async execute(builder: GraphQLSchemaBuilder.Interface): CoreGraphQLSchemaFactory.Return {
        builder.addTypeDefs(TYPE_DEFS);

        builder.addResolver<{ data: GetUserUploadPayloadUseCase.Input }>({
            path: "FmQuery.getUserUploadPayload",
            dependencies: [GetUserUploadPayloadUseCase],
            resolver(getUserUploadPayload: GetUserUploadPayloadUseCase.Interface) {
                return async ({ args }) => {
                    const result = await getUserUploadPayload.execute(args.data);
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

export const UserUploadGraphQLSchema = CoreGraphQLSchemaFactory.createImplementation({
    implementation: UserUploadGraphQLSchemaImpl,
    dependencies: []
});
