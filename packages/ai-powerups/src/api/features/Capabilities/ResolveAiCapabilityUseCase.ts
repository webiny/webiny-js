import { Result } from "@webiny/feature/api";
import { Encryption } from "@webiny/api-core/features/encryption/index.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import { GetDecryptedSettingsUseCase } from "~/api/features/GetDecryptedSettings/index.js";
import { ConfiguredAiModelsService } from "~/api/features/ConfiguredAiModels/index.js";
import { sdkNameFromModel } from "~/api/features/shared/modelId.js";
import { AiCapability } from "./abstractions.js";
import { ResolveAiCapabilityUseCase } from "./abstractions.js";
import type { IResolvedAiCapability } from "./abstractions.js";
import { isCapabilityEnabled } from "./types.js";
import { AiCapabilityDisabledError } from "./AiCapabilityDisabledError.js";
import { AiModelNotAvailableError } from "./AiModelNotAvailableError.js";
import { AiCapabilityNotConfiguredError } from "./AiCapabilityNotConfiguredError.js";
import type { AiCapabilityOverride } from "./types.js";
import type { AiModelRoleId } from "~/api/features/ModelRoles/index.js";
import type { IAiPowerUpsSettings } from "~/api/types.js";

const SETTINGS_PATH = "Settings → AI Power-Ups";

/**
 * Turns a capability id into the model, credential and prompt text a use case needs.
 *
 * This is the single place that knows the precedence rules. Before it existed, six use cases each
 * read `providers.presets[0]`, re-derived the SDK name from the model string and decrypted the key
 * themselves, so "which model runs this feature" had six answers that only happened to agree.
 *
 * Precedence: a capability's pinned connection+model, else its chosen role, else its declared
 * default role, else the `standard` role. The last step does not apply to `vision`, which fails
 * rather than sending images to a model that may not accept them.
 *
 * There is deliberately no environment-variable fallback. A project whose settings say one thing
 * and whose requests use another is the exact confusion this replaces.
 */
class ResolveAiCapabilityUseCaseImpl implements ResolveAiCapabilityUseCase.Interface {
    private capabilityLookup: Map<string, AiCapability.Interface>;

    constructor(
        capabilities: AiCapability.Interface[],
        private getSettings: GetDecryptedSettingsUseCase.Interface,
        private encryption: Encryption.Interface,
        private configuredModels: ConfiguredAiModelsService.Interface
    ) {
        this.capabilityLookup = new Map(capabilities.map(c => [c.id, c]));
    }

    async execute(
        capabilityId: string,
        model?: string
    ): Promise<Result<IResolvedAiCapability, Error>> {
        const capability = this.capabilityLookup.get(capabilityId);

        if (!capability) {
            // Nothing a project can do about this one: the caller passed an unregistered id.
            return Result.fail(
                new Error(
                    `Unknown AI capability "${capabilityId}". Register it with the AiCapability abstraction.`
                )
            );
        }

        const settingsResult = await this.getSettings.execute();
        if (settingsResult.isFail()) {
            if (settingsResult.error instanceof NotAuthorizedError) {
                return Result.fail(settingsResult.error);
            }
            return Result.fail(new Error("Failed to load AI Power-Ups settings."));
        }

        const settings = settingsResult.value;
        const entry = settings.capabilities?.items?.[capabilityId];

        /*
         * Checked here rather than at every call site, so a capability switched off in settings is
         * off for the GraphQL mutation as much as for the button that usually triggers it. The
         * admin hides the affordance too, but that is a courtesy and this is the actual gate.
         */
        if (!isCapabilityEnabled(entry)) {
            return Result.fail(
                new AiCapabilityDisabledError(capabilityId, capability.label, SETTINGS_PATH)
            );
        }

        const override: AiCapabilityOverride = entry?.overrides ?? {};

        /*
         * A model chosen on a workflow step (R169): run on the connection of its provider. No
         * role, no pinned override, no standard fallback. The enabled gate above already ran, so
         * a switched off capability or a lapsed licence still stops a step.
         *
         * The model must also still be one of the configured models, the list the step was saved
         * against: one the provider dropped since would only fail later, inside the model call,
         * with a generic reason instead of this typed one. A failed read is the service's fixed
         * error (it logged the raw one).
         */
        if (model !== undefined) {
            const found = await this.configuredModels.findConnection(model);
            if (found.isFail()) {
                return Result.fail(found.error);
            }
            if (!found.value) {
                return Result.fail(new AiModelNotAvailableError(model));
            }
            const configured = await this.configuredModels.list();
            if (configured.isFail()) {
                return Result.fail(configured.error);
            }
            if (!configured.value.some(item => item.id === model)) {
                return Result.fail(new AiModelNotAvailableError(model));
            }
            return Result.ok({
                capabilityId,
                model,
                connection: {
                    sdkName: found.value.sdkName,
                    apiKey: await this.encryption.decrypt(found.value.apiKeyEncrypted)
                },
                roleId: null,
                fellBackToStandard: false,
                guidance: capability.guidance ?? "",
                additionalInstructions: override.additionalInstructions?.trim() ?? ""
            });
        }

        const selection = this.selectModel(settings, capability.defaultRole, override);
        if (selection.isFail()) {
            return Result.fail(selection.error);
        }

        const { connectionId, model: selectedModel, roleId, fellBackToStandard } = selection.value;

        const connection = settings.connections?.presets?.find(c => c.id === connectionId);

        if (!connection) {
            return Result.fail(
                new AiCapabilityNotConfiguredError(
                    `"${capability.label}" points at a connection that no longer exists. Pick one under ${SETTINGS_PATH} → Model roles.`
                )
            );
        }

        if (!connection.apiKey) {
            return Result.fail(
                new AiCapabilityNotConfiguredError(
                    `The connection "${connection.name}" has no API key. Add one under ${SETTINGS_PATH} → Connections.`
                )
            );
        }

        /*
         * A model is stored fully qualified ("anthropic/claude-sonnet-4-5") and a connection stores
         * its vendor separately, so the two can disagree if a connection is re-pointed at another
         * vendor after a role was filled. Catching it here beats a provider-side auth error.
         */
        const modelSdkName = sdkNameFromModel(selectedModel);
        if (modelSdkName && connection.sdkName && modelSdkName !== connection.sdkName) {
            return Result.fail(
                new AiCapabilityNotConfiguredError(
                    `The model "${selectedModel}" cannot run on the "${connection.name}" connection, which is a ${connection.sdkName} credential. Fix the pairing under ${SETTINGS_PATH} → Model roles.`
                )
            );
        }

        return Result.ok({
            capabilityId,
            model: selectedModel,
            connection: {
                sdkName: modelSdkName || connection.sdkName,
                apiKey: connection.apiKey
            },
            roleId,
            fellBackToStandard,
            // Always the capability's own. Projects adjust prompts by appending, never by
            // replacing, because for most capabilities the prompt is the output contract.
            guidance: capability.guidance ?? "",
            additionalInstructions: override.additionalInstructions?.trim() ?? ""
        });
    }

    private selectModel(
        settings: IAiPowerUpsSettings,
        defaultRole: AiModelRoleId,
        override: AiCapabilityOverride
    ): Result<
        {
            connectionId: string;
            model: string;
            roleId: AiModelRoleId | null;
            fellBackToStandard: boolean;
        },
        Error
    > {
        // A pinned connection+model wins outright. Both halves are required; one alone is a
        // half-finished edit, so it is ignored rather than guessed at.
        if (override.connectionId && override.model) {
            return Result.ok({
                connectionId: override.connectionId,
                model: override.model,
                roleId: null,
                fellBackToStandard: false
            });
        }

        const roles = settings.modelRoles?.roles;
        const requestedRole = (override.roleId || defaultRole) as AiModelRoleId;
        const requested = roles?.[requestedRole];

        if (requested?.connectionId && requested.model) {
            return Result.ok({
                connectionId: requested.connectionId,
                model: requested.model,
                roleId: requestedRole,
                fellBackToStandard: false
            });
        }

        /*
         * `vision` never falls back. Work on this role sends images, and nothing guarantees the
         * Standard model accepts them, so falling through would trade a clear "set a Vision model"
         * for a provider error about image input, or a text-only model silently guessing.
         *
         * Upgrades are not broken by this: `ModelRolesHandler` seeds `vision` from the legacy
         * preset alongside `standard`, so a project that ran image work on `providers.presets[0]`
         * keeps running it there, with the choice visible on the settings screen. A capability can
         * still be pointed at another role deliberately through its `roleId` override.
         */
        if (requestedRole === "vision") {
            return Result.fail(
                new AiCapabilityNotConfiguredError(
                    `No model is configured for the "vision" role, and image work does not fall back to Standard. Pick one under ${SETTINGS_PATH} → Model roles.`
                )
            );
        }

        /*
         * Every other role falls back to `standard`. Running cheap work on a stronger model is
         * always correct, only more expensive.
         */
        const standard = roles?.standard;

        if (standard?.connectionId && standard.model) {
            return Result.ok({
                connectionId: standard.connectionId,
                model: standard.model,
                roleId: "standard",
                fellBackToStandard: requestedRole !== "standard"
            });
        }

        return Result.fail(
            new AiCapabilityNotConfiguredError(
                `No model is configured for the "${requestedRole}" role. Pick one under ${SETTINGS_PATH} → Model roles.`
            )
        );
    }
}

export const ResolveAiCapabilityUseCaseImplementation =
    ResolveAiCapabilityUseCase.createImplementation({
        implementation: ResolveAiCapabilityUseCaseImpl,
        dependencies: [
            [AiCapability, { multiple: true }],
            GetDecryptedSettingsUseCase,
            Encryption,
            ConfiguredAiModelsService
        ]
    });
