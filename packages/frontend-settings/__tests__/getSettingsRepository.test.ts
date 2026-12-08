import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import { Container } from "@webiny/di";
import { GetFrontendSettingsGateway } from "~/admin/features/getSettings/abstractions.js";
import { GetFrontendSettingsRepository } from "~/admin/features/getSettings/abstractions.js";
import { GetFrontendSettingsRepository as RepositoryImpl } from "~/admin/features/getSettings/GetFrontendSettingsRepository.js";
import { CACHE_KEY } from "~/admin/features/settingsCache.js";
import { settingsCache } from "~/admin/features/settingsCache.js";

/*
 * Every live preview consumer asks for the settings when it mounts. They must share one request,
 * and a failed request must not be cached, so a retry can still load the Frontend Domain.
 */
const createRepository = (execute: () => Promise<any>) => {
    const container = new Container();
    const gateway = { execute: vi.fn(execute) };
    container.registerInstance(GetFrontendSettingsGateway, gateway);
    container.register(RepositoryImpl);
    return { repository: container.resolve(GetFrontendSettingsRepository), gateway };
};

describe("GetFrontendSettingsRepository (admin)", () => {
    beforeEach(() => {
        settingsCache.delete(CACHE_KEY);
    });

    it("shares one request between concurrent callers", async () => {
        const settings = { domain: "https://example.com", starterKits: [] };
        const { repository, gateway } = createRepository(async () => settings);

        const results = await Promise.all([repository.execute(), repository.execute()]);

        expect(results.map(result => result.value)).toEqual([settings, settings]);
        expect(gateway.execute).toHaveBeenCalledTimes(1);
        expect(settingsCache.get(CACHE_KEY)).toEqual(settings);
    });

    it("does not cache a failed request", async () => {
        const settings = { domain: "https://example.com", starterKits: [] };
        let fail = true;
        const { repository, gateway } = createRepository(async () => {
            if (fail) {
                throw new Error("Network error");
            }
            return settings;
        });

        const failed = await repository.execute();
        expect(failed.isFail()).toBe(true);
        expect(failed.error.message).toBe("Network error");
        expect(failed.error.is("Core/Error/Unknown")).toBe(true);
        expect(settingsCache.has(CACHE_KEY)).toBe(false);

        fail = false;
        const loaded = await repository.execute();
        expect(loaded.value).toEqual(settings);
        expect(gateway.execute).toHaveBeenCalledTimes(2);
    });

    it("loads the defaults when no settings are saved yet", async () => {
        const { repository } = createRepository(async () => null);

        const result = await repository.execute();

        expect(result.value).toEqual({ domain: "http://localhost:3000", starterKits: [] });
    });
});
