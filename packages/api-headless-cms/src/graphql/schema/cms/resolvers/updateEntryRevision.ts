import { CoreGraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.core.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { createUpdateEntryRevisionResolver } from "../updateEntryResolver.js";

class UpdateEntryRevisionResolverImpl implements CoreGraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("api-headless-cms/UpdateEntryRevisionResolver");

    async execute(
        builder: CoreGraphQLSchemaFactory.SchemaBuilder
    ): CoreGraphQLSchemaFactory.Return {
        builder.addResolver({
            path: "CmsMutation.updateEntryRevision",
            resolver: createUpdateEntryRevisionResolver
        });

        return builder;
    }
}

export const UpdateEntryRevisionResolver = CoreGraphQLSchemaFactory.createImplementation({
    implementation: UpdateEntryRevisionResolverImpl,
    dependencies: []
});
