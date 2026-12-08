import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { LocalStorage } from "@webiny/app/exports/admin/local-storage.js";
import { TenantContext } from "@webiny/app-admin/exports/admin/tenancy.js";
import { DashboardLayoutGateway } from "~/Dashboard/dashboardLayout/repository/abstractions.js";
import { DashboardLayoutRepository as RepositoryAbstraction } from "~/Dashboard/dashboardLayout/repository/abstractions.js";
import { DashboardLayoutRepository } from "~/Dashboard/dashboardLayout/repository/DashboardLayoutRepository.js";
import type { DashboardLayoutData } from "~/Dashboard/dashboardLayout/types.js";

const LAYOUT: DashboardLayoutData = { columns: [["a"], ["b"]], hidden: ["c"], columnCount: 2 };

function setup(stored: DashboardLayoutData | null | GatewayError, saveError?: GatewayError) {
    const storage = new Map<string, unknown>();
    const saved: DashboardLayoutData[] = [];
    let tenant = "root";

    const container = new Container();
    container.registerInstance(LocalStorage, {
        get: <T>(key: string) => storage.get(key) as T | undefined,
        set: (key: string, value: unknown) => {
            storage.set(key, value);
        },
        remove: (key: string) => {
            storage.delete(key);
        },
        clear: () => storage.clear(),
        keys: () => [...storage.keys()]
    });
    container.registerInstance(TenantContext, {
        getCurrentTenant: () => tenant,
        setTenant: () => {},
        onTenantChange: () => () => {}
    });
    container.registerInstance(DashboardLayoutGateway, {
        get: async () => {
            if (stored instanceof GatewayError) {
                throw stored;
            }
            return stored;
        },
        save: async (layout: DashboardLayoutData) => {
            if (saveError) {
                throw saveError;
            }
            saved.push(layout);
            return layout;
        }
    });
    container.register(DashboardLayoutRepository);
    const repository = container.resolve(RepositoryAbstraction);

    const setTenant = (id: string) => {
        tenant = id;
    };

    return { repository, storage, saved, setTenant };
}

describe("DashboardLayoutRepository", () => {
    it("caches the fetched layout per tenant and user", async () => {
        const { repository, setTenant } = setup(LAYOUT);
        expect(repository.getCached("user-1")).toBeNull();

        const result = await repository.fetch("user-1");

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(LAYOUT);
        expect(repository.getCached("user-1")).toEqual(LAYOUT);
        expect(repository.getCached("user-2")).toBeNull();
        setTenant("acme");
        expect(repository.getCached("user-1")).toBeNull();
    });

    it("fails with DashboardLayoutNotFoundError and clears the cache when nothing is stored", async () => {
        const { repository } = setup(null);
        await repository.save("user-1", LAYOUT);

        const result = await repository.fetch("user-1");

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Dashboard/Layout/NotFound")).toBe(true);
        expect(repository.getCached("user-1")).toBeNull();
    });

    it("fails with the gateway's error as a DomainError and keeps the cache when the fetch fails", async () => {
        const error = new GatewayError({
            code: "Security/Identity/NotAuthenticated",
            message: "Only a signed-in identity has a dashboard."
        });
        const { repository, storage } = setup(error);
        storage.set("dashboard:root:user-1", { version: 1, layout: LAYOUT });

        const result = await repository.fetch("user-1");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(result.error.is("Security/Identity/NotAuthenticated")).toBe(true);
        expect(repository.getCached("user-1")).toEqual(LAYOUT);
    });

    it("caches a saved layout and sends it to the API", async () => {
        const { repository, saved } = setup(null);

        await repository.save("user-1", LAYOUT);

        expect(repository.getCached("user-1")).toEqual(LAYOUT);
        expect(saved).toEqual([LAYOUT]);
    });

    it("restores the previous cache entry when the save fails", async () => {
        const error = new GatewayError({ code: "Core/Error/Unknown", message: "Network down." });
        const previous: DashboardLayoutData = { columns: [["x"]], hidden: [], columnCount: 1 };
        const { repository, storage } = setup(null, error);
        storage.set("dashboard:root:user-1", { version: 1, layout: previous });

        const result = await repository.save("user-1", LAYOUT);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBe(error);
        expect(repository.getCached("user-1")).toEqual(previous);
    });

    it("leaves no cache entry when the first save fails", async () => {
        const error = new GatewayError({ code: "Core/Error/Unknown", message: "Network down." });
        const { repository, storage } = setup(null, error);

        const result = await repository.save("user-1", LAYOUT);

        expect(result.isFail()).toBe(true);
        expect(storage.has("dashboard:root:user-1")).toBe(false);
    });

    it("ignores a cache entry written by another version", () => {
        const { repository, storage } = setup(null);
        storage.set("dashboard:root:user-1", { version: 0, layout: LAYOUT });

        expect(repository.getCached("user-1")).toBeNull();
    });
});
