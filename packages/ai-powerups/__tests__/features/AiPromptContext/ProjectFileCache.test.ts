import { describe, it, expect } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import {
    KeyNotFoundError,
    KeyValueStoreRepository
} from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyValueStore } from "@webiny/api-core/features/keyValueStore/KeyValueStore.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { ProjectFileCache as ProjectFileCacheAbstraction } from "~/api/features/AiPromptContext/abstractions.js";
import { ProjectFileCache } from "~/api/features/AiPromptContext/ProjectFileCache.js";

/**
 * In-memory repository that keeps every scope separate, like the real one. The cache goes through
 * the real tenant `KeyValueStore`, so the tests also cover the scope that store picks.
 */
class InMemoryKeyValueStoreRepository {
    public readonly values = new Map<string, unknown>();
    public readonly expiresAt = new Map<string, Date | undefined>();

    async get(key: string, scope: string) {
        const scopedKey = `${scope}:${key}`;
        if (!this.values.has(scopedKey)) {
            return Result.fail(new KeyNotFoundError(key));
        }
        return Result.ok(this.values.get(scopedKey));
    }

    async set(key: string, value: unknown, scope: string, options?: { expiresAt?: Date }) {
        this.values.set(`${scope}:${key}`, value);
        this.expiresAt.set(`${scope}:${key}`, options?.expiresAt);
        return Result.ok();
    }
}

const createCache = (store: InMemoryKeyValueStoreRepository, tenant: { current: string }) => {
    const container = new Container();
    container.registerInstance(
        KeyValueStoreRepository,
        store as unknown as KeyValueStoreRepository.Interface
    );
    container.registerInstance(TenantContext, {
        getTenant: () => ({ id: tenant.current })
    } as unknown as TenantContext.Interface);
    container.register(KeyValueStore);
    container.register(ProjectFileCache);
    return container.resolve(ProjectFileCacheAbstraction);
};

const FILES = [{ id: "file-1", name: "secret.txt", content: "Tenant A secret", tokenCount: 4 }];

describe("ProjectFileCache", () => {
    it("returns cached files to the tenant that cached them", async () => {
        const store = new InMemoryKeyValueStoreRepository();
        const tenant = { current: "tenant-a" };
        const cache = createCache(store, tenant);

        await cache.set("project-1", 1, FILES);

        const result = await cache.get("project-1", 1);
        expect(result).toEqual({ files: FILES, hit: true });
    });

    it("does not return cached files of another tenant for the same project id", async () => {
        const store = new InMemoryKeyValueStoreRepository();
        const tenant = { current: "tenant-a" };
        const cache = createCache(store, tenant);

        await cache.set("project-1", 1, FILES);

        tenant.current = "tenant-b";
        const result = await cache.get("project-1", 1);
        expect(result).toEqual({ files: [], hit: false });
    });

    it("stores entries in the tenant scope, not the global one", async () => {
        const store = new InMemoryKeyValueStoreRepository();
        const cache = createCache(store, { current: "tenant-a" });

        await cache.set("project-1", 1, FILES);

        const keys = [...store.values.keys()];
        expect(keys).toHaveLength(1);
        expect(keys[0].startsWith("tenant-a:")).toBe(true);
    });

    it("stores entries with an expiry date 30 days ahead", async () => {
        const store = new InMemoryKeyValueStoreRepository();
        const cache = createCache(store, { current: "tenant-a" });

        await cache.set("project-1", 1, FILES);

        const [expiresAt] = [...store.expiresAt.values()];
        const days = (expiresAt!.getTime() - Date.now()) / (24 * 60 * 60 * 1000);
        expect(days).toBeGreaterThan(29.9);
        expect(days).toBeLessThanOrEqual(30.1);
    });
});
