import { DomainError } from "@webiny/feature/admin";
import { beforeEach, describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { settingsCache } from "~/shared/settingsCache.js";
import { GetSettingsUseCase as GetSettingsAbstraction } from "./getSettings/abstractions/index.js";
import { GetSettingsUseCase } from "./getSettings/GetSettingsUseCase.js";
import { GetSettingsRepository } from "./getSettings/GetSettingsRepository.js";
import { GetSettingsGateway } from "./getSettings/GetSettingsGateway.js";
import { UpdateSettingsUseCase as UpdateSettingsAbstraction } from "./updateSettings/abstractions/index.js";
import { UpdateSettingsUseCase } from "./updateSettings/UpdateSettingsUseCase.js";
import { UpdateSettingsRepository } from "./updateSettings/UpdateSettingsRepository.js";
import { UpdateSettingsGateway } from "./updateSettings/UpdateSettingsGateway.js";

type Answer = { envelope?: Record<string, unknown>; error?: unknown };

/*
 * Runs the real gateways, repositories and use cases. Only the GraphQL client is mocked: it answers
 * with the given envelope, or throws the given error.
 */
function setup(answer: Answer) {
    const client: MainGraphQLClient.Interface = {
        execute: async () => {
            if (answer.error) {
                throw answer.error;
            }
            // Reads go through Website Builder's `getSettings`, saves through `frontend.updateSettings`.
            return {
                websiteBuilder: { getSettings: answer.envelope },
                frontend: { updateSettings: answer.envelope }
            } as any;
        }
    };

    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(GetSettingsGateway).inSingletonScope();
    container.register(GetSettingsRepository).inSingletonScope();
    container.register(GetSettingsUseCase);
    container.register(UpdateSettingsGateway).inSingletonScope();
    container.register(UpdateSettingsRepository).inSingletonScope();
    container.register(UpdateSettingsUseCase);

    return {
        getSettings: container.resolve(GetSettingsAbstraction),
        updateSettings: container.resolve(UpdateSettingsAbstraction)
    };
}

describe("Website Builder settings", () => {
    beforeEach(() => {
        settingsCache.clear();
    });

    it("returns the stored settings", async () => {
        const { getSettings } = setup({
            envelope: { data: { domain: "https://www.example.com" }, error: null }
        });

        const result = await getSettings.execute();

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ previewDomain: "https://www.example.com" });
    });

    it("returns the default preview domain when no settings are stored yet", async () => {
        const { getSettings } = setup({ envelope: { data: null, error: null } });

        const result = await getSettings.execute();

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ previewDomain: "http://localhost:3000" });
    });

    it("fails with the API's error and caches nothing when loading fails", async () => {
        const { getSettings } = setup({
            envelope: {
                data: null,
                error: { code: "Security/NotAuthorized", message: "Not authorized!", data: {} }
            }
        });

        const result = await getSettings.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Security/NotAuthorized")).toBe(true);
        expect(result.error.message).toBe("Not authorized!");
        expect(settingsCache.size).toBe(0);
    });

    it("caches the settings once they are saved", async () => {
        const { updateSettings } = setup({ envelope: { data: true, error: null } });

        const result = await updateSettings.execute({ previewDomain: "https://www.example.com" });

        expect(result.isOk()).toBe(true);
        expect([...settingsCache.values()]).toEqual([{ previewDomain: "https://www.example.com" }]);
    });

    it("fails with the API's error and leaves the cache alone when saving fails", async () => {
        const { updateSettings } = setup({
            envelope: {
                data: null,
                error: {
                    code: "WebsiteBuilder/Settings/ValidationError",
                    message: "Invalid domain.",
                    data: { field: "domain" }
                }
            }
        });

        const result = await updateSettings.execute({ previewDomain: "not a domain" });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("WebsiteBuilder/Settings/ValidationError");
        expect(result.error.data).toEqual({ field: "domain" });
        expect(settingsCache.size).toBe(0);
    });
});
