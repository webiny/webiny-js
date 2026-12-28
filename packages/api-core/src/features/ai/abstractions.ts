import { createAbstraction } from "@webiny/feature/api";
import type { Constructor } from "@webiny/di";
import type { generateText } from "ai";
import type { streamText } from "ai";
import type { LanguageModel } from "ai";
import type { FlexibleSchema, ToolSet } from "ai";

// AiSdk

/**
 * What a model accepts, as published in the model catalog. A capability that isn't listed is unknown,
 * and unknown is treated as unsupported: a parameter the model may reject is not sent.
 */
export interface IAiModelSupports {
    tools?: boolean;
    vision?: boolean;
    temperature?: boolean;
}

export interface IAiSdkModel {
    id: string; // raw model id, e.g. "claude-sonnet-4-5"
    name: string; // human-friendly name, e.g. "Claude Sonnet 4.5"
    deprecated?: Date;
    endOfLife?: Date;
    supports?: IAiModelSupports;
}

export interface IAiSdk {
    languageModel(modelId: string): LanguageModel;
}

/** A single AI SDK instance (e.g. OpenAI, Anthropic) that resolves model instances. */
export const AiSdk = createAbstraction<IAiSdk>("AiSdk");

export namespace AiSdk {
    export type Interface = IAiSdk;
}

// AiSdkFactory

export interface IAiSdkFactory {
    readonly id: string; // machine id, e.g. "anthropic"
    readonly name: string; // human-friendly name, e.g. "Anthropic"
    readonly models: readonly IAiSdkModel[]; // static model list, no API call needed
    /** Provider shutdown dates also apply when the published catalog is stale. */
    readonly retirements?: ReadonlyMap<string, Date>;
    execute(apiKey?: string): Promise<IAiSdk>;
}

/** Factory that asynchronously initialises an AI SDK. Register one per provider namespace. */
export const AiSdkFactory = createAbstraction<IAiSdkFactory>("AiSdkFactory");

export namespace AiSdkFactory {
    export type Interface = IAiSdkFactory;
}

// AiConnection

export interface IAiConnectionInline {
    readonly sdkName: string;
    readonly apiKey?: string;
}

export interface IAiConnection extends IAiConnectionInline {
    readonly id: string;
}

// AiConnectionFactory

export interface IAiConnectionFactory {
    execute(): Promise<IAiConnection>;
}

/** Factory that asynchronously produces an AiConnection. */
export const AiConnectionFactory = createAbstraction<IAiConnectionFactory>("AiConnectionFactory");

export namespace AiConnectionFactory {
    export type Interface = IAiConnectionFactory;
}

// Ai

type SDKGenerateTextParams = Parameters<typeof generateText>[0];
type SDKStreamTextParams = Parameters<typeof streamText>[0];

export type AiGenerateTextParams = Omit<SDKGenerateTextParams, "model"> & {
    model: string;
    connection?: string | IAiConnectionInline;
};
export type AiStreamTextParams = Omit<SDKStreamTextParams, "model"> & {
    model: string;
    connection?: string | IAiConnectionInline;
};

export interface AiModel {
    providerId: string; // e.g. "anthropic"
    providerName: string; // e.g. "Anthropic"
    modelId: string; // e.g. "claude-sonnet-4-5"
    modelName: string; // e.g. "Claude Sonnet 4.5"
    deprecated: Date | undefined;
    endOfLife: Date | undefined;
    supports: IAiModelSupports | undefined;
}

export interface IAi {
    generateText(params: AiGenerateTextParams): ReturnType<typeof generateText>;
    streamText(params: AiStreamTextParams): Promise<ReturnType<typeof streamText>>;
    listModels(): Promise<AiModel[]>;
    listModelsByConnections(): Promise<AiModel[]>;
    listModelsByConnection(connection: string | IAiConnectionInline): Promise<AiModel[]>;
}

/** Interact with AI language models using registered providers. */
export const Ai = createAbstraction<IAi>("Ai");

export namespace Ai {
    export type Interface = IAi;
    export type GenerateTextParams = AiGenerateTextParams;
    export type StreamTextParams = AiStreamTextParams;
}

// AiModelRegistry

export interface IAiModelRegistry {
    listModels(): Promise<AiModel[]>;
}

/** Single source of truth for available AI models. Decoratable to restrict the model list. */
export const AiModelRegistry = createAbstraction<IAiModelRegistry>("AiModelRegistry");

export namespace AiModelRegistry {
    export type Interface = IAiModelRegistry;
}

// AiModelCatalog

export interface AiCatalogProvider {
    id: string; // Matches `AiSdkFactory.id`, e.g. "anthropic".
    name: string; // Human-friendly name, e.g. "Anthropic".
    models: IAiSdkModel[];
}

export interface IAiModelCatalog {
    /** Returns `undefined` when the catalog can't be loaded. */
    listProviders(): Promise<AiCatalogProvider[] | undefined>;
}

/** The published list of providers and models Webiny supports. SDK factories still gate what is offered. */
export const AiModelCatalog = createAbstraction<IAiModelCatalog>("AiModelCatalog");

export namespace AiModelCatalog {
    export type Interface = IAiModelCatalog;
}

// AiSdkToolDefinition

/**
 * Behavioural hints about a tool. Purely advisory — they never replace a permission check.
 * Names mirror the MCP tool annotations so they can be forwarded verbatim to MCP clients,
 * which use them to decide what to auto-approve and what to confirm with the user.
 */
export interface IAiSdkToolAnnotations {
    /** Tool does not modify state. */
    readOnlyHint?: boolean;
    /** Tool may perform destructive updates (only meaningful when not read-only). */
    destructiveHint?: boolean;
    /** Repeated calls with the same arguments have no additional effect. */
    idempotentHint?: boolean;
    /** Tool interacts with entities outside its own closed world. */
    openWorldHint?: boolean;
}

/**
 * Where a tool is offered: `"assistant"` is every AI run Webiny drives itself (the Admin assistant,
 * content generation), `"mcp"` is the project's MCP endpoint, where an outside agent calls it.
 */
export type AiSdkToolSurface = "assistant" | "mcp";

/**
 * What a tool DOES. This is the half that injects use cases, so it is built only for a tool the
 * model actually calls, and only at the moment it calls it.
 */
export interface IAiSdkToolHandler<TInput = any> {
    execute(input: TInput): Promise<unknown>;
}

/**
 * What a tool IS: everything the model is told about it, plus the class that runs it.
 *
 * Carries no behaviour and no dependencies, which is what makes the registry cheap to read.
 * `AiSdkTools` builds every definition to assemble the tool set, and builds a handler only for a
 * tool the model actually calls.
 */
export interface IAiSdkToolDefinition<TInput = any> {
    readonly name: string;
    readonly description: string;
    /**
     * The tool's arguments, as an object schema. Don't name an argument `tenant`: MCP reserves it.
     * On a connection that covers several tenants, MCP adds a required `tenant` argument to every
     * tool and runs the call in that tenant, taking it out before the tool sees its arguments. A
     * tool that defines `tenant` itself is left out of MCP, with an error in the log.
     */
    readonly inputSchema: FlexibleSchema<TInput>;
    /** Human-friendly display name. Falls back to `name` when omitted. */
    readonly title?: string;
    readonly annotations?: IAiSdkToolAnnotations;
    /**
     * Where the tool is offered. Leave it out and it is offered everywhere, which is what almost
     * every tool wants: register it once and both the assistant and MCP clients get it. Name one
     * surface only for a tool that makes no sense on the other, e.g. one that hands the person an
     * Admin link (useless to someone already in Admin).
     */
    readonly availableIn?: readonly AiSdkToolSurface[];
    readonly handler: Constructor<IAiSdkToolHandler<TInput>>;
}

/**
 * A tool AI agents can call: register one and the Admin assistant offers it, and so does the
 * project's MCP endpoint (`<api>/mcp`), where outside agents such as Claude or ChatGPT call it as
 * the signed-in user. `availableIn` limits it to one of the two; a project hides any tool from MCP
 * alone with `<McpServer.HiddenTools tools={["toolName"]} />`. Don't name a
 * tool argument `tenant`: MCP reserves it for the tenant a call runs in, on a connection that covers
 * several tenants, and leaves out a tool that defines it.
 */
export const AiSdkToolDefinition = createAbstraction<IAiSdkToolDefinition>("AiSdkToolDefinition");

/**
 * The behaviour half of a tool, built on demand through {@link AiSdkToolHandlerResolver}.
 *
 * Implementations are NOT registered against this abstraction. The definition points at the class
 * directly, exactly as `HttpRouteDefinition` points at its `HttpRouteHandler`. Declaring them
 * through it is what attaches their dependency metadata.
 */
export const AiSdkToolHandler = createAbstraction<IAiSdkToolHandler>("AiSdkToolHandler");

export namespace AiSdkToolDefinition {
    export type Interface<TInput = any> = IAiSdkToolDefinition<TInput>;
    export type Annotations = IAiSdkToolAnnotations;
    export type Surface = AiSdkToolSurface;
}

export namespace AiSdkToolHandler {
    export type Interface<TInput = any> = IAiSdkToolHandler<TInput>;
}

// AiSdkToolHandlerResolver

export interface IAiSdkToolHandlerResolver {
    resolve<TInput>(handler: Constructor<IAiSdkToolHandler<TInput>>): IAiSdkToolHandler<TInput>;
}

/**
 * Builds the behaviour half of a tool on demand.
 *
 * Something has to turn `tool.handler` (a class) into an instance, and that needs the container.
 * Rather than injecting the container into the tool registry, it lives behind this one narrow
 * abstraction, so everything else depends on `resolve(handler)` and stays testable with a stub.
 */
export const AiSdkToolHandlerResolver = createAbstraction<IAiSdkToolHandlerResolver>(
    "AiSdkToolHandlerResolver"
);

export namespace AiSdkToolHandlerResolver {
    export type Interface = IAiSdkToolHandlerResolver;
}

// AiSdkTools

export interface IAiSdkToolSetOptions {
    /**
     * Leave out every tool not declared read-only (see `isReadOnlyTool`). For a run nobody watches,
     * such as content generation: it has no one to approve a change, so it must not be offered one.
     */
    readOnly?: boolean;
}

export interface IAiSdkTools {
    getToolSet(options?: IAiSdkToolSetOptions): ToolSet;
}

/**
 * Collection of AI SDK tools. Returns a ready-to-use ToolSet for generateText/streamText: the
 * tools offered to the assistant, i.e. every one not limited to MCP (`availableIn`).
 */
export const AiSdkTools = createAbstraction<IAiSdkTools>("AiSdkTools");

export namespace AiSdkTools {
    export type Interface = IAiSdkTools;
    export type Options = IAiSdkToolSetOptions;
}
