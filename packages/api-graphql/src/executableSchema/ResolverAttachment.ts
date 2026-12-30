import { addResolversToSchema } from "@graphql-tools/schema";
import { extendResolversFromInterfaces } from "@graphql-tools/schema";
import { getNamedType } from "graphql";
import { GraphQLSchema } from "graphql";
import { isInputObjectType } from "graphql";
import { isInterfaceType } from "graphql";
import { isObjectType } from "graphql";
import { isScalarType } from "graphql";
import { isSpecifiedScalarType } from "graphql";
import { isUnionType } from "graphql";
import type { GraphQLArgument } from "graphql";
import type { GraphQLField } from "graphql";
import type { GraphQLInputField } from "graphql";
import type { GraphQLInterfaceType } from "graphql";
import type { GraphQLObjectType } from "graphql";
import type { GraphQLScalarType } from "graphql";
import type { GraphQLUnionType } from "graphql";
import type { Resolvers } from "~/types.js";

interface AttachOptions {
    inheritResolversFromInterfaces?: boolean;
}

type TypeWithResolvers = GraphQLObjectType | GraphQLInterfaceType | GraphQLUnionType;

/*
 * Puts resolvers onto a schema in place. The result is the same as addResolversToSchema from graphql-tools with
 * updateResolversInPlace, in one pass over the resolvers. That one also walks the whole schema three times, to update
 * default values and replaced types.
 *
 * What the single pass can't do still goes through the library: default values that go through a scalar, and anything
 * unusual, like resolvers of an enum or of a missing field.
 */
export class ResolverAttachment {
    private static readonly FIELD_FUNCTIONS = ["resolve", "subscribe"];

    private scalarDefault: boolean | undefined;

    private constructor(private readonly schema: GraphQLSchema) {}

    static to(schema: GraphQLSchema): ResolverAttachment {
        return new ResolverAttachment(schema);
    }

    // Whether a default value can go through a scalar that isn't built into GraphQL, like `Number` or `Date`.
    // Resolvers don't add or remove default values, so the schema is only searched once.
    hasScalarDefault(): boolean {
        this.scalarDefault ??= this.findScalarDefault();
        return this.scalarDefault;
    }

    attach(resolvers: Resolvers<any>, options: AttachOptions = {}): GraphQLSchema {
        const allResolvers = options.inheritResolversFromInterfaces
            ? extendResolversFromInterfaces(this.schema, resolvers)
            : resolvers;

        // The library attaches everything again, so it doesn't matter how far the single pass got.
        if (!this.hasScalarDefault() && this.attachInOnePass(allResolvers)) {
            return this.schema;
        }

        return addResolversToSchema({
            schema: this.schema,
            resolvers: allResolvers,
            updateResolversInPlace: true
        });
    }

    private findScalarDefault(): boolean {
        const isScalarDefault = ResolverAttachment.isScalarDefault;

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

    // Returns false when it finds something only the library can attach, or reports as a mistake.
    private attachInOnePass(resolvers: Record<string, any>): boolean {
        const scalars: GraphQLScalarType[] = [];

        for (const typeName in resolvers) {
            const typeResolvers = resolvers[typeName];
            const type = this.schema.getType(typeName);
            if (!type || !typeResolvers || typeof typeResolvers !== "object") {
                return false;
            }

            if (isScalarType(type)) {
                const keepsName = ResolverAttachment.keepsName(type, typeResolvers);
                if (isSpecifiedScalarType(type) || !keepsName) {
                    return false;
                }
                scalars.push(type);
                continue;
            }

            const canHaveResolvers =
                isObjectType(type) || isInterfaceType(type) || isUnionType(type);
            if (!canHaveResolvers || !ResolverAttachment.attachToType(type, typeResolvers)) {
                return false;
            }
        }

        // The library knows how to set up a scalar. In a schema with nothing else, it has nothing else to walk.
        addResolversToSchema({
            schema: new GraphQLSchema({ types: scalars, assumeValid: true }),
            resolvers: Object.fromEntries(scalars.map(({ name }) => [name, resolvers[name]])),
            updateResolversInPlace: true
        });

        return true;
    }

    private static isScalarDefault(
        this: void,
        input: GraphQLArgument | GraphQLInputField
    ): boolean {
        if (input.defaultValue === undefined || input.defaultValue === null) {
            return false;
        }
        const namedType = getNamedType(input.type);
        // The default of an input object can hold scalars at any depth, so it always counts.
        return (
            isInputObjectType(namedType) ||
            (isScalarType(namedType) && !isSpecifiedScalarType(namedType))
        );
    }

    // A scalar whose resolver has another name renames the type, and then the whole schema has to be updated.
    private static keepsName(type: GraphQLScalarType, resolver: Record<string, unknown>): boolean {
        return [resolver.name, resolver.__name].every(name => {
            return name === undefined || name === type.name;
        });
    }

    private static attachToType(
        type: TypeWithResolvers,
        typeResolvers: Record<string, unknown>
    ): boolean {
        const fields = isUnionType(type) ? {} : type.getFields();

        for (const name in typeResolvers) {
            const resolver = typeResolvers[name];
            const field = fields[name];

            if (name === "__resolveType" && !isObjectType(type)) {
                Object.assign(type, { resolveType: resolver });
            } else if (name === "__isTypeOf" && isObjectType(type)) {
                Object.assign(type, { isTypeOf: resolver });
            } else if (
                !field ||
                !ResolverAttachment.attachToField(field, resolver, typeResolvers)
            ) {
                return false;
            }
        }

        return true;
    }

    private static attachToField(
        field: GraphQLField<unknown, unknown>,
        resolver: unknown,
        typeResolvers: object
    ): boolean {
        if (typeof resolver === "function") {
            field.resolve = resolver.bind(typeResolvers);
            return true;
        }
        if (!resolver || typeof resolver !== "object") {
            return false;
        }
        const isFieldFunction = (key: string) => ResolverAttachment.FIELD_FUNCTIONS.includes(key);
        if (!Object.keys(resolver).every(isFieldFunction)) {
            return false;
        }
        Object.assign(field, resolver);
        return true;
    }
}
