import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetFrontendSettingsFeature } from "~/admin/features/getSettings/feature.js";
import { UpdateFrontendSettingsFeature } from "~/admin/features/updateSettings/feature.js";
import { CACHE_KEY } from "~/admin/features/settingsCache.js";
import { settingsCache } from "~/admin/features/settingsCache.js";

const createContainer = (respond: () => unknown) => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    GetFrontendSettingsFeature.register(container);
    UpdateFrontendSettingsFeature.register(container);
    return container;
};

describe("frontend settings use cases (admin)", () => {
    beforeEach(() => {
        // The settings cache is module-level, so every test starts from an empty one.
        settingsCache.delete(CACHE_KEY);
    });

    it("GetFrontendSettings fails with the API's error, code unchanged", async () => {
        const container = createContainer(() => ({
            frontend: {
                getSettings: {
                    data: null,
                    error: {
                        code: "Security/Identity/NotAuthorized",
                        message: "Not authorized!",
                        data: null
                    }
                }
            }
        }));
        const { useCase } = GetFrontendSettingsFeature.resolve(container);

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Security/Identity/NotAuthorized")).toBe(true);
        expect(result.error.message).toBe("Not authorized!");
        expect(settingsCache.has(CACHE_KEY)).toBe(false);
    });

    it("UpdateFrontendSettings fails with the API's invalid domain error and keeps the cache", async () => {
        const settings = { domain: "https://example.com", starterKits: [] };
        settingsCache.set(CACHE_KEY, settings);
        const container = createContainer(() => ({
            frontend: {
                updateSettings: {
                    data: null,
                    error: {
                        code: "FrontendSettings/Settings/InvalidDomain",
                        message: '"example" is not a valid frontend domain.',
                        data: { domain: "example" }
                    }
                }
            }
        }));
        const { useCase } = UpdateFrontendSettingsFeature.resolve(container);

        const result = await useCase.execute({ domain: "example" });

        expect(result.isFail()).toBe(true);
        expect(result.error.is("FrontendSettings/Settings/InvalidDomain")).toBe(true);
        expect(result.error.message).toBe('"example" is not a valid frontend domain.');
        expect(result.error.data).toEqual({ domain: "example" });
        expect(settingsCache.get(CACHE_KEY)).toEqual(settings);
    });

    it("UpdateFrontendSettings clears the cached settings when it succeeds", async () => {
        settingsCache.set(CACHE_KEY, { domain: "https://old.example.com", starterKits: [] });
        const container = createContainer(() => ({
            frontend: { updateSettings: { data: true, error: null } }
        }));
        const { useCase } = UpdateFrontendSettingsFeature.resolve(container);

        const result = await useCase.execute({ domain: "https://new.example.com" });

        expect(result.value).toBe(true);
        expect(settingsCache.has(CACHE_KEY)).toBe(false);
    });
});
