import { CoreGraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.core.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";

class CmsQueryTypeDefsImpl implements CoreGraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("api-headless-cms/CmsQueryTypeDefs");

    async execute(
        builder: CoreGraphQLSchemaFactory.SchemaBuilder
    ): CoreGraphQLSchemaFactory.Return {
        builder.addTypeDefs(/* GraphQL */ `
            type CmsQuery {
                getEntry(
                    modelId: ID!
                    where: JSON!
                    fields: [String!]!
                    preview: Boolean
                ): CmsEntryResponse!
                listEntries(
                    modelId: ID!
                    where: JSON
                    sort: JSON
                    limit: Int
                    after: String
                    search: String
                    fields: [String!]!
                    preview: Boolean
                ): CmsListResponse!
                getModel(modelId: ID!): CmsModelResponse!
            }

            extend type Query {
                cms: CmsQuery!
            }
        `);

        return builder;
    }
}

export const CmsQueryTypeDefs = CoreGraphQLSchemaFactory.createImplementation({
    implementation: CmsQueryTypeDefsImpl,
    dependencies: []
});
