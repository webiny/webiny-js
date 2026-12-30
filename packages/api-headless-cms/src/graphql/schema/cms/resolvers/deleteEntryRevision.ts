import { CoreGraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.core.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { createDeleteEntryRevisionResolver } from "../deleteEntryResolver.js";

class DeleteEntryRevisionResolverImpl implements CoreGraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("api-headless-cms/DeleteEntryRevisionResolver");

    async execute(
        builder: CoreGraphQLSchemaFactory.SchemaBuilder
    ): CoreGraphQLSchemaFactory.Return {
        builder.addResolver({
            path: "CmsMutation.deleteEntryRevision",
            resolver: createDeleteEntryRevisionResolver
        });

        return builder;
    }
}

export const DeleteEntryRevisionResolver = CoreGraphQLSchemaFactory.createImplementation({
    implementation: DeleteEntryRevisionResolverImpl,
    dependencies: []
});
