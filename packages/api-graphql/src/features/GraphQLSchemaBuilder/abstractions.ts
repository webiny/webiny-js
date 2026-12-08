import { createAbstraction } from "@webiny/feature/api";
import type { ResolverDecorator } from "~/types.js";
import type { TypeDefs } from "~/types.js";
import type { Dependency } from "@webiny/di";
import type { IGraphQLSchema } from "~/graphql/abstractions.public.js";

export interface ResolverConfig<TArgs = any, TParent = any> {
    path: string;
    dependencies?: Dependency[];
    resolver: (
        ...resolvedDeps: any[]
    ) => (params: { parent: TParent; args: TArgs; context: any; info: any }) => any;
}

export interface IGraphQLSchemaBuilder {
    addTypeDefs(typeDefs: TypeDefs): this;
    addResolver<TArgs = any, TParent = any>(config: ResolverConfig<TArgs, TParent>): this;
    /**
     * Bridge for legacy (parent, args, ctx, info) resolver objects.
     * Walks a nested resolvers map and registers each leaf as an addResolver() call.
     */
    addLegacyResolvers(resolvers: Record<string, any>, prefix?: string): this;
    /**
     * @internal This method needs revisiting, to align with DI concepts.
     */
    addResolverDecorator(path: string, decorator: ResolverDecorator): this;
    build(): IGraphQLSchema;
}

export const GraphQLSchemaBuilder =
    createAbstraction<IGraphQLSchemaBuilder>("GraphQLSchemaBuilder");

export namespace GraphQLSchemaBuilder {
    export type Interface = IGraphQLSchemaBuilder;
    export type Config<TArgs = any> = ResolverConfig<TArgs>;
}

export interface IGraphQLSchemaComposer {
    build(): Promise<IGraphQLSchema>;
    /**
     * Combines every factory's schema key. Returns null when any factory has no key, because its
     * output can then only be known by running it.
     */
    getSchemaKey(): Promise<string | null>;
}

export const GraphQLSchemaComposer =
    createAbstraction<IGraphQLSchemaComposer>("GraphQLSchemaComposer");

export namespace GraphQLSchemaComposer {
    export type Interface = IGraphQLSchemaComposer;
}
