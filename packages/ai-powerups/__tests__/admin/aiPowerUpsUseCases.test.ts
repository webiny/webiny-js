import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { SettingsCache } from "~/admin/features/settings/shared/abstractions.js";
import type { IAiPowerUpsSettings } from "~/admin/features/settings/shared/abstractions.js";
import { GetSettingsFeature } from "~/admin/features/settings/getSettings/feature.js";
import { UpdateSettingsFeature } from "~/admin/features/settings/updateSettings/feature.js";
import { CompareEntryRevisionsFeature } from "~/admin/features/compareEntryRevisions/feature.js";
import { CompareEntryRevisionsUseCase } from "~/admin/features/compareEntryRevisions/abstractions.js";
import { GenerateEntryContentFeature } from "~/admin/features/generateEntryContent/feature.js";
import { GenerateEntryContentUseCase } from "~/admin/features/generateEntryContent/abstractions.js";
import { ListModelsFeature } from "~/admin/features/listModels/feature.js";
import { ListModelsRepository } from "~/admin/features/listModels/abstractions.js";
import { ListCapabilitiesFeature } from "~/admin/features/listCapabilities/feature.js";
import { CompareRevisionsError } from "~/admin/domain/errors.js";

/*
 * The settings cache is a module-level singleton (`settingsCache`), so each test that touches
 * settings gets its own cache instance instead of the shared one.
 */
const createContainer = (respond: (query: string) => unknown) => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async ({ query }: { query: string }) => respond(query)
    } as unknown as MainGraphQLClient.Interface);
    return container;
};

const withFreshSettingsCache = (container: Container) => {
    let data: IAiPowerUpsSettings | null = null;
    container.registerInstance(SettingsCache, {
        get: () => data,
        set: (value: IAiPowerUpsSettings) => {
            data = value;
        }
    });
    return container.resolve(SettingsCache);
};

const graphQLError = (message: string, code?: string) => {
    return new Error("GraphQL errors", {
        cause: [{ message, extensions: code ? { code } : undefined }]
    });
};

const settings = {
    readerPersonas: { presets: [{ id: "p1", name: "Reader", description: "" }] }
} as unknown as IAiPowerUpsSettings;

describe("AI Power-Ups admin use cases", () => {
    it("UpdateSettings fails with the API's validation error, code and invalid fields unchanged", async () => {
        const invalidFields = {
            "connections.presets.0.apiKey": { code: "too_small", message: "Key is required." }
        };
        const container = createContainer(() => ({
            aiPowerUps: {
                updateSettings: {
                    data: null,
                    error: {
                        code: "AiPowerUps/Settings/ValidationError",
                        message: "Validation failed.",
                        data: { invalidFields }
                    }
                }
            }
        }));
        const cache = withFreshSettingsCache(container);
        UpdateSettingsFeature.register(container);
        const { useCase } = UpdateSettingsFeature.resolve(container);

        const result = await useCase.execute(settings);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        expect((error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(error.message).toBe("Validation failed.");
        if (!error.is("AiPowerUps/Settings/ValidationError")) {
            throw new Error("Expected the validation error.");
        }
        // Narrowed to `SettingsValidationError`: `data.invalidFields` is typed.
        expect(error.data.invalidFields).toEqual(invalidFields);
        // A failed save leaves the cache alone.
        expect(cache.get()).toBeNull();
    });

    it("UpdateSettings caches the saved settings", async () => {
        const container = createContainer(() => ({
            aiPowerUps: { updateSettings: { data: settings, error: null } }
        }));
        const cache = withFreshSettingsCache(container);
        UpdateSettingsFeature.register(container);
        const { useCase } = UpdateSettingsFeature.resolve(container);

        const result = await useCase.execute(settings);

        expect(result.value).toEqual(settings);
        expect(cache.get()).toEqual(settings);
    });

    it("GetSettings fails with the GraphQL error's code and message, and caches nothing", async () => {
        const container = createContainer(() => {
            throw graphQLError("Not authorized!", "SECURITY_NOT_AUTHORIZED");
        });
        const cache = withFreshSettingsCache(container);
        GetSettingsFeature.register(container);
        const { useCase } = GetSettingsFeature.resolve(container);

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error.is("SECURITY_NOT_AUTHORIZED")).toBe(true);
        expect(result.error.message).toBe("Not authorized!");
        expect(cache.get()).toBeNull();
    });

    it("GetSettings returns the settings and serves the next call from the cache", async () => {
        let calls = 0;
        const container = createContainer(() => {
            calls++;
            return { aiPowerUps: { getSettings: settings } };
        });
        withFreshSettingsCache(container);
        GetSettingsFeature.register(container);
        const { useCase } = GetSettingsFeature.resolve(container);

        const first = await useCase.execute();
        const second = await useCase.execute();

        expect(first.value).toEqual(settings);
        expect(second.value).toEqual(settings);
        expect(calls).toBe(1);
    });

    it("CompareEntryRevisions fails with the API's error code and message", async () => {
        const container = createContainer(() => ({
            cms: {
                compareEntryRevisions: {
                    data: null,
                    error: {
                        code: "AiPowerUps/RevisionComparison/Failed",
                        message: "Revision not found.",
                        data: null
                    }
                }
            }
        }));
        CompareEntryRevisionsFeature.register(container);
        const useCase = container.resolve(CompareEntryRevisionsUseCase);

        const result = await useCase.execute({
            modelId: "article",
            revisionId1: "a#0001",
            revisionId2: "a#0002"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("AiPowerUps/RevisionComparison/Failed")).toBe(true);
        expect(result.error.message).toBe("Revision not found.");
    });

    it("CompareEntryRevisions fails with CompareRevisionsError when the API returns no comparison", async () => {
        const container = createContainer(() => ({
            cms: { compareEntryRevisions: { data: null, error: null } }
        }));
        CompareEntryRevisionsFeature.register(container);
        const useCase = container.resolve(CompareEntryRevisionsUseCase);

        const result = await useCase.execute({
            modelId: "article",
            revisionId1: "a#0001",
            revisionId2: "a#0002"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(CompareRevisionsError);
        expect(result.error.is("AiPowerUps/RevisionComparison/Failed")).toBe(true);
    });

    it("GenerateEntryContent fails with the capability error the API returns", async () => {
        const container = createContainer(() => {
            throw graphQLError(
                '"CMS entry generation" is switched off. Turn it back on under Settings → AI Power-Ups → Capabilities.',
                "AiPowerUps/Capability/Disabled"
            );
        });
        GenerateEntryContentFeature.register(container);
        const useCase = container.resolve(GenerateEntryContentUseCase);

        const result = await useCase.execute({ prompt: "Write it", modelId: "article" });

        expect(result.isFail()).toBe(true);
        expect(result.error.is("AiPowerUps/Capability/Disabled")).toBe(true);
        expect(result.error.message).toContain("is switched off");
    });

    it("GenerateEntryContent succeeds when the mutation is queued", async () => {
        const container = createContainer(() => ({
            aiPowerUps: { generateEntryContent: { id: "task-1" } }
        }));
        GenerateEntryContentFeature.register(container);
        const useCase = container.resolve(GenerateEntryContentUseCase);

        const result = await useCase.execute({ prompt: "Write it", modelId: "article" });

        expect(result.isOk()).toBe(true);
    });

    it("ListModels fails with the default gateway code when the request fails without one", async () => {
        const container = createContainer(() => {
            throw new Error("Network error: Failed to fetch");
        });
        ListModelsFeature.register(container);
        const { useCase } = ListModelsFeature.resolve(container);
        const repository = container.resolve(ListModelsRepository);

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Core/Error/Unknown")).toBe(true);
        expect(result.error.message).toBe("Network error: Failed to fetch");
        expect(repository.getModels()).toEqual([]);
    });

    it("ListModels loads the models into the repository", async () => {
        const container = createContainer(() => ({
            aiPowerUps: {
                listModels: [
                    {
                        providerId: "anthropic",
                        providerName: "Anthropic",
                        modelId: "claude",
                        modelName: "Claude",
                        deprecated: null,
                        endOfLife: null
                    }
                ]
            }
        }));
        ListModelsFeature.register(container);
        const { useCase } = ListModelsFeature.resolve(container);
        const repository = container.resolve(ListModelsRepository);

        const result = await useCase.execute();

        expect(result.isOk()).toBe(true);
        expect(repository.getModels().map(model => model.modelId)).toEqual(["claude"]);
    });

    it("ListCapabilities fails with the GraphQL error's code", async () => {
        const container = createContainer(() => {
            throw graphQLError("Not authorized!", "SECURITY_NOT_AUTHORIZED");
        });
        ListCapabilitiesFeature.register(container);
        const { useCase } = ListCapabilitiesFeature.resolve(container);

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error.is("SECURITY_NOT_AUTHORIZED")).toBe(true);
    });
});
