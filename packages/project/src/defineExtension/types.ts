import React from "react";
import { z } from "zod";
import { type ExtensionInstanceModelContext } from "~/defineExtension/index.js";
import { type AppName } from "~/abstractions/types.js";
import { type ExtensionHosting } from "~/extensions/hosting/hostingType.js";

export type ExtensionTags = {
    [key: string]: string | undefined;
    appName?: AppName;
    runtimeContext?: "app-build" | "project" | "cli";
    hosting?: ExtensionHosting;
};

/*
 * The tags a definition passes to `defineExtension`. Unlike `ExtensionTags`, which also describes
 * the partial tag filters passed to `getProjectConfig`, `hosting` is required: the hosting type the
 * extension works in, or "all". Rendering it in a project of another hosting type throws, and a new
 * extension can't end up in every hosting type by leaving the tag out.
 */
export type ExtensionDefinitionTags = ExtensionTags & {
    hosting: ExtensionHosting;
};

/**
 * How a definition gives its params schema: the schema itself (static), or a function that builds
 * it from the project (dynamic), e.g. to check with `zodSrcPath` that a file exists.
 */
export type ExtensionParamsSchemaFunction<TParamsSchema extends z.ZodTypeAny = z.ZodTypeAny> = (
    ctx: ExtensionInstanceModelContext
) => TParamsSchema;

export type ExtensionParamsSchemaDefinition<TParamsSchema extends z.ZodTypeAny = z.ZodTypeAny> =
    | TParamsSchema
    | ExtensionParamsSchemaFunction<TParamsSchema>;

/** Props every extension component takes, whatever its schema. They are not params. */
export type ExtensionMetaProps = {
    remove?: boolean;
    before?: string;
    after?: string;
    name?: string;
};

/**
 * The props an extension takes in JSX: the input side of its schema, so a `.default()` param is
 * optional.
 */
export type ExtensionReactComponentProps<TParamsSchema extends z.ZodTypeAny> =
    z.input<TParamsSchema> & ExtensionMetaProps;

/** The props `render` receives: the parsed params (defaults and transforms applied), plus the meta props. */
export type ExtensionRenderProps<TParamsSchema extends z.ZodTypeAny> = z.output<TParamsSchema> &
    ExtensionMetaProps;

export interface DefineExtensionParams<TParamsSchema extends z.ZodTypeAny> {
    type: string;
    tags: ExtensionDefinitionTags;
    description?: string;
    multiple?: boolean;
    paramsSchema?: ExtensionParamsSchemaDefinition<TParamsSchema>;
    /** Receives the parsed params: defaults and transforms applied. */
    build?: (
        params: z.output<TParamsSchema>,
        ctx: ExtensionInstanceModelContext
    ) => Promise<void> | void;
    /** Receives the parsed params: defaults and transforms applied. */
    validate?: (params: z.output<TParamsSchema>) => Promise<void> | void;
    /**
     * Receives the parsed params, whether the schema is static or a function. It isn't called when
     * the params don't parse: validation reports them.
     */
    render?: (props: ExtensionRenderProps<TParamsSchema>) => React.ReactNode;
}
