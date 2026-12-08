import { CoreGraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import type { IGraphQLSchemaBuilder } from "@webiny/api-graphql/features/GraphQLSchemaBuilder/abstractions.js";
import { JsonScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { LongScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { IconScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { RefInputScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { NumberScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { AnyScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { DateTimeScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { DateTimeZScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { DateScalar } from "@webiny/api-graphql/builtInTypes/index.js";
import { TimeScalar } from "@webiny/api-graphql/builtInTypes/index.js";

const BASE_TYPES = `
    type Query
    type Mutation
    scalar JSON
    scalar Long
    scalar Icon
    scalar RefInput
    scalar Number
    scalar Any
    scalar Date
    scalar DateTime
    scalar DateTimeZ
    scalar Time

    type Error {
        code: String
        message: String
        data: JSON
        stack: String
    }

    type BooleanResponse {
        data: Boolean
        error: Error
    }
`;

const SCALAR_RESOLVERS: Record<string, any> = {
    JSON: JsonScalar,
    Long: LongScalar,
    Icon: IconScalar,
    RefInput: RefInputScalar,
    Number: NumberScalar,
    Any: AnyScalar,
    DateTime: DateTimeScalar,
    DateTimeZ: DateTimeZScalar,
    Date: DateScalar,
    Time: TimeScalar
};

/**
 * The base of the core API schema: the root Query/Mutation, shared scalars and their
 * implementations, and the shared Error/BooleanResponse types. The actual domains (security,
 * users, system, wcp) are their own CoreGraphQLSchemaFactory implementations — order between
 * core factories does not matter, the engine merges all typeDefs in a single pass.
 */
class ApiCoreSchemaFactoryImpl implements CoreGraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("api-core/ApiCoreSchemaFactoryImpl");

    async execute(builder: IGraphQLSchemaBuilder): Promise<IGraphQLSchemaBuilder> {
        builder.addTypeDefs(BASE_TYPES);

        // Scalar implementations (scalar type objects, not container-resolving resolvers).
        builder.addLegacyResolvers(SCALAR_RESOLVERS);

        return builder;
    }
}

export const ApiCoreSchemaFactory = CoreGraphQLSchemaFactory.createImplementation({
    implementation: ApiCoreSchemaFactoryImpl,
    dependencies: []
});
