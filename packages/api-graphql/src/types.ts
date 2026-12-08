import type { GraphQLScalarType } from "graphql";
import type { GraphQLFieldResolver as BaseGraphQLFieldResolver } from "graphql";
import type { GraphQLSchema } from "graphql";
import type { Plugin } from "@webiny/plugins/types.js";
import type { Context } from "@webiny/api/types.js";
import type { GenericRecord } from "@webiny/api/types.js";
import type { ResolversComposition } from "@graphql-tools/resolvers-composition";
import type { IResolvers } from "@graphql-tools/utils";
import type { TypeSource } from "@graphql-tools/utils";

export interface GraphQLScalarPlugin extends Plugin {
    type: "graphql-scalar";
    scalar: GraphQLScalarType;
}

export type GraphQLFieldResolver<
    TSource = any,
    TArgs = any,
    TContext = Context
> = BaseGraphQLFieldResolver<TSource, TContext, TArgs>;

export type TypeDefs = TypeSource;

export interface GraphQLSchemaPluginTypeArgs {
    context?: any;
    args?: any;
    source?: any;
}

export type Resolvers<TContext> = IResolvers<any, TContext>;

export type ResolverDecorator<TSource = any, TContext = any, TArgs = any> = ResolversComposition<
    GraphQLFieldResolver<TSource, TContext, TArgs>
>;

export type ResolverDecorators = GenericRecord<string, ResolverDecorator[]>;

export interface GraphQLSchemaDefinition<TContext = any> {
    typeDefs: TypeDefs;
    resolvers?: Resolvers<TContext>;
    resolverDecorators?: ResolverDecorators;
}

export interface GraphQLSchemaPlugin<TContext extends Context = Context> extends Plugin {
    type: "graphql-schema";
    schema: GraphQLSchemaDefinition<TContext>;
}

export interface GraphQLRequestBody {
    query: string;
    variables?: Record<string, any> | null;
    operationName?: string;
}

export interface GraphQLBeforeQueryPlugin<TContext extends Context = Context> extends Plugin {
    type: "graphql-before-query";
    apply(params: { body: GraphQLRequestBody; schema: GraphQLSchema; context: TContext }): void;
}

export interface GraphQLAfterQueryPlugin<TContext extends Context = Context> extends Plugin {
    type: "graphql-after-query";
    apply(params: {
        result: any;
        body: GraphQLRequestBody;
        schema: GraphQLSchema;
        context: TContext;
    }): void;
}
