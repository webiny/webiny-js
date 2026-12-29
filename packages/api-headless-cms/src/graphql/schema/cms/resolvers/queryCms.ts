import { CoreGraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.core.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";

class QueryCmsResolverImpl implements CoreGraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("api-headless-cms/QueryCmsResolver");

    async execute(
        builder: CoreGraphQLSchemaFactory.SchemaBuilder
    ): CoreGraphQLSchemaFactory.Return {
        builder.addResolver({
            path: "Query.cms",
            resolver() {
                /**
                 * Returns an empty object that serves as a namespace for CMS queries.
                 * Actual query operations (getEntry, getEntryById, listEntries, etc.) are resolved
                 * by dedicated resolvers registered under the CmsQuery type.
                 */
                return () => ({});
            }
        });

        return builder;
    }
}

export const QueryCmsResolver = CoreGraphQLSchemaFactory.createImplementation({
    implementation: QueryCmsResolverImpl,
    dependencies: []
});
