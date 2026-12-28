import type { ICmsGraphQLSchemaPlugin } from "~/plugins/index.js";
import { createCmsGraphQLSchemaPlugin } from "~/plugins/index.js";
import { webinyScalars } from "~/graphql/scalars/webinyScalars.js";

export const createBaseContentSchema = (): ICmsGraphQLSchemaPlugin => {
    const plugin = createCmsGraphQLSchemaPlugin({
        typeDefs: /* GraphQL */ `
            scalar RevisionId
            scalar JSON
            scalar Long
            scalar RefInput
            scalar Number
            scalar Any
            scalar Date
            scalar DateTime
            scalar DateTimeZ
            scalar Time
            scalar Icon

            type Query

            type Mutation {
                _empty: String
            }

            enum CmsEntryStatusType {
                latest
                published
            }
        `,
        resolvers: {
            ...webinyScalars,
            Mutation: {
                _empty: () => "_empty"
            }
        }
    });
    plugin.name = `headless-cms.graphql.schema.baseContentSchema`;

    return plugin;
};
