import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { settingsCache } from "~/shared/settingsCache.js";
import { SETTINGS_KEY } from "./constants.js";
import { GetEcommerceSettingsUseCase as GetAbstraction } from "./getSettings/abstractions/index.js";
import { GetEcommerceSettingsUseCase } from "./getSettings/GetEcommerceSettingsUseCase.js";
import { GetEcommerceSettingsRepository } from "./getSettings/GetEcommerceSettingsRepository.js";
import { GetEcommerceSettingsGateway } from "./getSettings/GetEcommerceSettingsGateway.js";
import { UpdateEcommerceSettingsUseCase as UpdateAbstraction } from "./updateSettings/abstractions/index.js";
import { UpdateEcommerceSettingsUseCase } from "./updateSettings/UpdateEcommerceSettingsUseCase.js";
import { UpdateEcommerceSettingsRepository } from "./updateSettings/UpdateEcommerceSettingsRepository.js";
import { UpdateEcommerceSettingsGateway } from "./updateSettings/UpdateEcommerceSettingsGateway.js";

const apiError = {
    code: "WebsiteBuilder/Integrations/Invalid",
    message: "Shopify store URL is invalid.",
    data: { integration: "shopify" }
};

function setup(envelope: Record<string, unknown>) {
    const client = {
        execute: async ({ query }: { query: string }) => {
            const operation = query.includes("updateIntegrations")
                ? "updateIntegrations"
                : "getIntegrations";
            return { websiteBuilder: { [operation]: envelope } };
        }
    } as unknown as MainGraphQLClient.Interface;

    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(GetEcommerceSettingsGateway).inSingletonScope();
    container.register(GetEcommerceSettingsRepository).inSingletonScope();
    container.register(GetEcommerceSettingsUseCase);
    container.register(UpdateEcommerceSettingsGateway).inSingletonScope();
    container.register(UpdateEcommerceSettingsRepository).inSingletonScope();
    container.register(UpdateEcommerceSettingsUseCase);

    return {
        getSettings: container.resolve(GetAbstraction),
        updateSettings: container.resolve(UpdateAbstraction)
    };
}

describe("Ecommerce (integrations) settings", () => {
    beforeEach(() => {
        settingsCache.delete(SETTINGS_KEY);
    });

    it("returns empty settings when none were saved", async () => {
        const { getSettings } = setup({ data: null, error: null });

        const result = await getSettings.execute();

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({});
    });

    it("fails with the API's code, message and data when reading fails, and caches nothing", async () => {
        const { getSettings } = setup({ data: null, error: apiError });

        const result = await getSettings.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is(apiError.code)).toBe(true);
        expect(result.error.message).toBe(apiError.message);
        expect(result.error.data).toEqual(apiError.data);
        expect(settingsCache.has(SETTINGS_KEY)).toBe(false);
    });

    it("fails with the API's error when saving fails, and doesn't cache the unsaved settings", async () => {
        const { updateSettings } = setup({ data: null, error: apiError });

        const result = await updateSettings.execute({ shopify: { storeUrl: "nope" } });

        expect(result.isFail()).toBe(true);
        expect(result.error.is(apiError.code)).toBe(true);
        expect(settingsCache.has(SETTINGS_KEY)).toBe(false);
    });

    it("caches saved settings, so the next read returns them", async () => {
        const settings = { shopify: { storeUrl: "https://store.example.com" } };
        const { updateSettings, getSettings } = setup({ data: true, error: null });

        const saved = await updateSettings.execute(settings);
        const read = await getSettings.execute();

        expect(saved.isOk()).toBe(true);
        expect(read.isOk()).toBe(true);
        expect(read.value).toEqual(settings);
    });
});
