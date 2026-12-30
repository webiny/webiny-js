import { addResolversToSchema } from "@graphql-tools/schema";
import { buildASTSchema } from "graphql";
import { ParsedSdl } from "@webiny/api-graphql";
import { ResolverAttachment } from "@webiny/api-graphql";
import { ResolverDecoration } from "@webiny/api-graphql";
import { ResolverMaps } from "@webiny/api-graphql";
import { TypeDefinitions } from "@webiny/api-graphql";
import type { Resolvers, TypeDefs } from "@webiny/api-graphql/types.js";
import type { ICmsGraphQLSchemaPlugin } from "~/plugins/index.js";
import type { GraphQLField, GraphQLSchema } from "graphql";
import { InPlaceResolvers } from "./InPlaceResolvers.js";

interface Params {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    plugins: ICmsGraphQLSchemaPlugin<any>[];
    // Production skips graphql's checks of the schema. Saving a model needs them there too.
    alwaysCheck?: boolean;
}

export const assertFieldDescriptionsAreStrings = (schema: GraphQLSchema): void => {
    const typeMap = schema.getTypeMap();

    for (const type of Object.values(typeMap)) {
        if (typeof (type as any).getFields !== "function") {
            continue;
        }

        const fields = (type as any).getFields() as Record<string, GraphQLField<any, any>>;
        for (const field of Object.values(fields)) {
            const desc = (field as any).description;
            if (desc !== null && desc !== undefined && typeof desc !== "string") {
                const message = `Invalid description type on ${type.name}.${field.name}: ${typeof desc}`;
                console.log(message);
                throw new Error(message);
            }
        }
    }
};

export const createExecutableSchema = (params: Params) => {
    const { plugins, alwaysCheck = false } = params;

    const typeDefs: TypeDefs[] = [];
    const resolvers: Resolvers<any>[] = [];

    const resolverDecoration = new ResolverDecoration();

    // Get schema definitions from plugins
    for (const plugin of plugins) {
        const schema = plugin.schema;
        if (schema.typeDefs) {
            typeDefs.push(schema.typeDefs);
        }
        if (schema.resolvers) {
            resolvers.push(schema.resolvers);
        }
        if (schema.resolverDecorators) {
            resolverDecoration.addDecorators(schema.resolverDecorators);
        }
    }

    const mergedResolvers = ResolverMaps.from(resolvers).merge();
    const parsedSdl = ParsedSdl.fromEnvironment();
    const schemaWithoutResolvers = buildASTSchema(
        TypeDefinitions.from(typeDefs).toDocument({ noLocation: parsedSdl.noLocation }),
        { assumeValid: parsedSdl.skipsChecks && !alwaysCheck }
    );
    const attachment = ResolverAttachment.to(schemaWithoutResolvers);
    const isSafeInPlace = InPlaceResolvers.for(attachment, mergedResolvers).isSafe();
    const decoratedResolvers = resolverDecoration.decorateResolvers(mergedResolvers);
    const executableSchema = isSafeInPlace
        ? attachment.attach(decoratedResolvers)
        : addResolversToSchema({ schema: schemaWithoutResolvers, resolvers: decoratedResolvers });
    assertFieldDescriptionsAreStrings(executableSchema);

    return parsedSdl.dropFrom(executableSchema);
};
