import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { AiModelRoleId } from "~/api/features/ModelRoles/index.js";

/**
 * One AI feature, declared so the settings screen can list it and a project can point it at a
 * different model or adjust its prompt.
 *
 * Features register these; nothing hardcodes the list. An extension that adds an AI feature gets a
 * row in Settings for free by registering a capability alongside it.
 */
export interface IAiCapability {
    /**
     * Stable, prefixed with its app (`cmsGenerateEntry`), and persisted as a settings key. Renaming
     * one orphans its overrides.
     *
     * No dots. The id becomes a key under `capabilities.items`, and the settings form names its
     * fields by dotted path, so `cms.generateEntry` reads as two levels of nesting.
     */
    readonly id: string;
    readonly label: string;
    readonly description: string;
    /** Which role supplies the model when the project has not overridden this capability. */
    readonly defaultRole: AiModelRoleId;
    /**
     * The capability's fixed system-prompt block, owned by the code and not configurable.
     *
     * Leave it undefined when the prompt is assembled per request (from a content model schema, a
     * component catalog, a persona) and the use case builds its own system text instead.
     *
     * Either way a project can only append to it, via `additionalInstructions`. These prompts carry
     * the output contract the surrounding code parses, so they are implementation, not settings.
     */
    readonly guidance?: string;
}

export const AiCapability = createAbstraction<IAiCapability>("AiPowerUpsAiCapability");

export namespace AiCapability {
    export type Interface = IAiCapability;
}

/**
 * What a capability looks like to a caller outside the api.
 *
 * `guidance` is deliberately absent: a prompt is implementation, and there is no reason to ship ours
 * over the wire to anyone who can read settings.
 */
export interface IAiCapabilitySummary {
    id: string;
    label: string;
    description: string;
    defaultRole: AiModelRoleId;
}

export interface IListAiCapabilitiesUseCase {
    execute(): Promise<Result<IAiCapabilitySummary[], Error>>;
}

/** Everything registered, for the settings screen to render a row per feature. */
export const ListAiCapabilitiesUseCase = createAbstraction<IListAiCapabilitiesUseCase>(
    "AiPowerUpsListAiCapabilitiesUseCase"
);

export namespace ListAiCapabilitiesUseCase {
    export type Interface = IListAiCapabilitiesUseCase;
    export type Summary = IAiCapabilitySummary;
}

export interface IResolvedAiCapability {
    capabilityId: string;
    /** Fully qualified, e.g. `"anthropic/claude-sonnet-4-5"`. */
    model: string;
    connection: {
        sdkName: string;
        apiKey: string;
    };
    /** Which role supplied the model. `null` when a capability override pinned it directly. */
    roleId: AiModelRoleId | null;
    /** True when the requested role was empty and `standard` filled in for it. */
    fellBackToStandard: boolean;
    /** The capability's own guidance. Empty when it assembles its prompt per request. */
    guidance: string;
    /** Project text to append to the system prompt. Empty when unset. */
    additionalInstructions: string;
}

export interface IResolveAiCapabilityUseCase {
    /**
     * Without `model` the model comes from the capability's override, role or the `standard` role.
     * With `model` (the full id, `"<provider>/<id>"`) it is used as given on the first settings
     * connection with a key for its provider (R169); the capability must still exist and be
     * enabled. Fails with `AiModelNotAvailableError` when no such connection exists or the model
     * is not one of the configured models (`ConfiguredAiModelsService.list`) any more.
     */
    execute(capabilityId: string, model?: string): Promise<Result<IResolvedAiCapability, Error>>;
}

export const ResolveAiCapabilityUseCase = createAbstraction<IResolveAiCapabilityUseCase>(
    "AiPowerUpsResolveAiCapabilityUseCase"
);

export namespace ResolveAiCapabilityUseCase {
    export type Interface = IResolveAiCapabilityUseCase;
    export type Resolution = IResolvedAiCapability;
}
