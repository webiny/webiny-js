import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { LocalStorage } from "@webiny/app/exports/admin/local-storage.js";
import { TenantContext } from "@webiny/app-admin/exports/admin/tenancy.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { DashboardLayoutRepositoryFeature } from "~/Dashboard/dashboardLayout/repository/feature.js";
import { LoadDashboardLayoutFeature } from "~/Dashboard/dashboardLayout/loadLayout/feature.js";
import { SaveDashboardLayoutFeature } from "~/Dashboard/dashboardLayout/saveLayout/feature.js";
import { FetchDashboardLayoutUseCase } from "~/Dashboard/dashboardLayout/loadLayout/abstractions.js";
import { SaveDashboardLayoutUseCase } from "~/Dashboard/dashboardLayout/saveLayout/abstractions.js";
import type { DashboardLayoutData } from "~/Dashboard/dashboardLayout/types.js";

const LAYOUT: DashboardLayoutData = { columns: [["a"], ["b"]], hidden: [], columnCount: 2 };

function setup(respond: () => unknown) {
    const storage = new Map<string, unknown>();
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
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
        getCurrentTenant: () => "root",
        setTenant: () => {},
        onTenantChange: () => () => {}
    } as unknown as TenantContext.Interface);
    DashboardLayoutRepositoryFeature.register(container);
    LoadDashboardLayoutFeature.register(container);
    SaveDashboardLayoutFeature.register(container);

    return {
        fetch: container.resolve(FetchDashboardLayoutUseCase),
        save: container.resolve(SaveDashboardLayoutUseCase)
    };
}

describe("dashboard layout use cases", () => {
    it("FetchDashboardLayout returns the stored layout", async () => {
        const { fetch } = setup(() => ({
            dashboard: { listDashboards: { data: [LAYOUT], error: null } }
        }));

        const result = await fetch.execute("user-1");

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(LAYOUT);
    });

    it("FetchDashboardLayout fails with Dashboard/Layout/NotFound when the user has no layout", async () => {
        const { fetch } = setup(() => ({
            dashboard: { listDashboards: { data: [], error: null } }
        }));

        const result = await fetch.execute("user-1");

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Dashboard/Layout/NotFound")).toBe(true);
    });

    it("FetchDashboardLayout fails with the API's error, code and data unchanged", async () => {
        const { fetch } = setup(() => ({
            dashboard: {
                listDashboards: {
                    data: null,
                    error: {
                        code: "Security/Identity/NotAuthenticated",
                        message: "Only a signed-in identity has a dashboard.",
                        data: { identity: null }
                    }
                }
            }
        }));

        const result = await fetch.execute("user-1");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Security/Identity/NotAuthenticated")).toBe(true);
        expect(result.error.message).toBe("Only a signed-in identity has a dashboard.");
        expect(result.error.data).toEqual({ identity: null });
    });

    it("SaveDashboardLayout fails with the API's validation error and its data", async () => {
        const { save } = setup(() => ({
            dashboard: {
                updateDashboard: {
                    data: null,
                    error: {
                        code: "Dashboard/Layout/Validation",
                        message: "columnCount must be between 2 and 4.",
                        data: { message: "columnCount must be between 2 and 4." }
                    }
                }
            }
        }));

        const result = await save.execute("user-1", LAYOUT);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        if (!error.is("Dashboard/Layout/Validation")) {
            throw new Error("Expected the validation error.");
        }
        // Narrowed to `DashboardValidationError`: `data` is typed.
        expect(error.data.message).toBe("columnCount must be between 2 and 4.");
    });

    it("SaveDashboardLayout fails with Core/Error/Unknown when the client throws", async () => {
        const { save } = setup(() => {
            throw new Error("Network error: offline");
        });

        const result = await save.execute("user-1", LAYOUT);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Core/Error/Unknown")).toBe(true);
        expect(result.error.message).toBe("Network error: offline");
    });
});
