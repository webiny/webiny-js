import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";

class WebsiteBuilderPageSchemaFactoryImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("workflows-wb/WebsiteBuilderPageSchemaFactory");

    public async execute(builder: GraphQLSchemaFactory.SchemaBuilder): GraphQLSchemaFactory.Return {
        builder.addTypeDefs(`
            type WbPageSystemWorkflow {
                workflowId: String
                reviewState: String
                stepId: String
                stepName: String
                stepState: String
            }

            extend type WbPageSystem {
                workflow: WbPageSystemWorkflow
            }
        `);

        return builder;
    }
}

export const WebsiteBuilderPageSchemaFactory = GraphQLSchemaFactory.createImplementation({
    implementation: WebsiteBuilderPageSchemaFactoryImpl,
    dependencies: []
});
