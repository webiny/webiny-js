import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { afterEach } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { compress } from "@webiny/utils/features/compression/legacy/gzip.js";
import { getStorageOps } from "@webiny/project-utils/testing/environment";
import type { ApiCoreStorageOperations } from "@webiny/api-core/types/core.js";
import { KeyValueStoreFeature } from "@webiny/api-core/features/keyValueStore/feature.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { ProjectFileCache as ProjectFileCacheAbstraction } from "~/api/features/AiPromptContext/abstractions.js";
import { ProjectFileCache } from "~/api/features/AiPromptContext/ProjectFileCache.js";

const DAY = 24 * 60 * 60 * 1000;

// Real key-value store on the configured storage, and a tenant to switch.
const setup = (tenantId: string) => {
    const container = new Container();
    const { keyValueStorageOperations } =
        getStorageOps<ApiCoreStorageOperations>("apiCore").storageOperations;

    let current = tenantId;
    const tenantContext = {
        getTenant: () => ({ id: current })
    } as unknown as TenantContext.Interface;
    container.registerInstance(TenantContext, tenantContext);

    KeyValueStoreFeature.register(container, keyValueStorageOperations);
    container.register(ProjectFileCache);

    return {
        cache: container.resolve(ProjectFileCacheAbstraction),
        globalStore: container.resolve(GlobalKeyValueStore),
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

    it("reads entries written to the global store under the tenant scope", async () => {
        const { cache, globalStore } = setup("tenant-a");

        // Before this change the cache wrote here itself, with the tenant id as the scope.
        const json = JSON.stringify({ files: FILES });
        const payload = await compress(json);
        const encoded = payload.toString("base64");
        await globalStore.set("AiProjectContext/project-1/v1", encoded, { scope: "tenant-a" });

        const result = await cache.get("project-1", 1);
        expect(result).toEqual({ files: FILES, hit: true });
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
