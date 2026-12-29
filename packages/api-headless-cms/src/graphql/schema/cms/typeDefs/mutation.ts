import { CoreGraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.core.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";

class CmsMutationTypeDefsImpl implements CoreGraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("api-headless-cms/CmsMutationTypeDefs");

    async execute(
        builder: CoreGraphQLSchemaFactory.SchemaBuilder
    ): CoreGraphQLSchemaFactory.Return {
        builder.addTypeDefs(/* GraphQL */ `
            type CmsMutation {
                createEntry(modelId: ID!, data: JSON!, fields: [String!]!): CmsEntryResponse!
                updateEntryRevision(
                    modelId: ID!
                    revisionId: ID!
                    data: JSON!
                    fields: [String!]!
                ): CmsEntryResponse!
                deleteEntryRevision(
                    modelId: ID!
                    revisionId: ID!
                    permanent: Boolean
                ): CmsDeleteResponse!
                publishEntryRevision(
                    modelId: ID!
                    revisionId: ID!
                    fields: [String!]!
                ): CmsEntryResponse!
                unpublishEntryRevision(
                    modelId: ID!
                    revisionId: ID!
                    fields: [String!]!
                ): CmsEntryResponse!
            }

            extend type Mutation {
                cms: CmsMutation!
            }
        `);

        return builder;
    }
}

export const CmsMutationTypeDefs = CoreGraphQLSchemaFactory.createImplementation({
    implementation: CmsMutationTypeDefsImpl,
    dependencies: []
});
