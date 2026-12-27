import type { GraphQLArgument } from "graphql";
import type { GraphQLInputField } from "graphql";
import type { GraphQLSchema } from "graphql";
import { getNamedType } from "graphql";
import { isInputObjectType } from "graphql";
import { isInterfaceType } from "graphql";
import { isObjectType } from "graphql";
import { isScalarType } from "graphql";
import { isSpecifiedScalarType } from "graphql";
import type { Resolvers } from "@webiny/api-graphql/types.js";
import { webinyScalars } from "./scalars/webinyScalars.js";

/*
 * Adding resolvers to a schema in place, which is faster than building a new schema, but changes how scalars behave:
 * - an extension's own scalar can skip its parseValue for inline values,
 * - default values go through the scalar's serialize first: an invalid `Number` default would reach the resolver as null.
 */
export class InPlaceResolvers {
    private static readonly SCALAR_METHODS = ["serialize", "parseValue", "parseLiteral"];

    private constructor(
        private readonly schema: GraphQLSchema,
        private readonly resolvers: Resolvers<any>
    ) {}

    static for(schema: GraphQLSchema, resolvers: Resolvers<any>): InPlaceResolvers {
        return new InPlaceResolvers(schema, resolvers);
    }

    isSafe(): boolean {
        return !this.hasCustomScalar() && !this.hasScalarDefault();
    }

    private hasCustomScalar(): boolean {
        return Object.entries(this.resolvers).some(([typeName, resolver]) => {
            if (!resolver || typeof resolver !== "object") {
                return false;
            }
            if (resolver === webinyScalars[typeName]) {
                return false;
            }
            return InPlaceResolvers.SCALAR_METHODS.some(method => {
                return method in resolver || `__${method}` in resolver;
            });
        });
    }

    // Whether a default value can go through a scalar that isn't built into GraphQL, like `Number` or `Date`.
    private hasScalarDefault(): boolean {
        const { isScalarDefault } = InPlaceResolvers;

        if (this.schema.getDirectives().some(directive => directive.args.some(isScalarDefault))) {
            return true;
        }

        return Object.values(this.schema.getTypeMap()).some(type => {
            if (isInputObjectType(type)) {
                return Object.values(type.getFields()).some(isScalarDefault);
            }
            if (isObjectType(type) || isInterfaceType(type)) {
                return Object.values(type.getFields()).some(field => {
                    return field.args.some(isScalarDefault);
                });
            }
            return false;
        });
    }

    private static isScalarDefault({
        type,
        defaultValue
    }: GraphQLArgument | GraphQLInputField): boolean {
        if (defaultValue === undefined || defaultValue === null) {
            return false;
        }
        const namedType = getNamedType(type);
        // The default of an input object can hold scalars at any depth, so it always counts.
        return (
            isInputObjectType(namedType) ||
            (isScalarType(namedType) && !isSpecifiedScalarType(namedType))
        );
    }
}
