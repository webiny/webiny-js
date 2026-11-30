import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { afterEach } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { getStorageOps } from "@webiny/api-core/testing/environment.js";
import { tenantNeutralScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import type { ApiCoreStorageOperationsBuilder } from "@webiny/api-core/types/core.js";
import { KeyValueStoreFeature } from "@webiny/api-core/features/keyValueStore/feature.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ProjectFileCache as ProjectFileCacheAbstraction } from "~/api/features/AiPromptContext/abstractions.js";
import { ProjectFileCache } from "~/api/features/AiPromptContext/ProjectFileCache.js";

const DAY = 24 * 60 * 60 * 1000;

/** Real key-value store on the configured storage, and a tenant to switch. */
const setup = (tenantId: string) => {
    const container = new Container();
    const { keyValueStorageOperations } = getStorageOps<ApiCoreStorageOperationsBuilder>(
        "apiCore"
    ).storageOperations({
        // The key-value store is keyed by its own scope, so it takes no scope tenant.
        scopeTenant: tenantNeutralScopeTenant
    });

    let current = tenantId;
    container.registerInstance(TenantContext, {
        getTenant: () => ({ id: current })
    } as unknown as TenantContext.Interface);
    container.registerInstance(Logger, {
        warn: () => undefined
    } as unknown as Logger.Interface);

    KeyValueStoreFeature.register(container, keyValueStorageOperations);
    container.register(ProjectFileCache);

    return {
        cache: container.resolve(ProjectFileCacheAbstraction),
        switchTenant: (id: string) => {
            current = id;
        }
    };
};

const FILES = [{ id: "file-1", name: "secret.txt", content: "Tenant A secret", tokenCount: 4 }];

describe("ProjectFileCache", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("returns cached files to the tenant that cached them", async () => {
        const { cache } = setup("tenant-a");

        await cache.set("project-1", 1, FILES);

        const result = await cache.get("project-1", 1);
        expect(result).toEqual({ files: FILES, hit: true });
    });

    it("does not return cached files of another tenant for the same project id", async () => {
        const { cache, switchTenant } = setup("tenant-a");

        await cache.set("project-1", 1, FILES);

        switchTenant("tenant-b");
        const result = await cache.get("project-1", 1);
        expect(result).toEqual({ files: [], hit: false });
    });

    it("keeps cached files for 30 days", async () => {
        const { cache } = setup("tenant-a");
        const start = Date.now();

        await cache.set("project-1", 1, FILES);

        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(start + 29 * DAY);
        const fresh = await cache.get("project-1", 1);
        expect(fresh.hit).toBe(true);

        vi.setSystemTime(start + 31 * DAY);
        const expired = await cache.get("project-1", 1);
        expect(expired).toEqual({ files: [], hit: false });
    });
});
