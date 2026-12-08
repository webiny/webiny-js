import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/index.js";
import { LogInFeature } from "./feature.js";
import { AuthenticationContextFeature } from "~/features/security/AuthenticationContext/feature.js";
import { IdentityContextFeature } from "~/features/security/IdentityContext/feature.js";
import { TenancyFeature } from "~/features/tenancy/feature.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { NoPermissionsError } from "~/domain/security/errors.js";
import { TenantSelectionFailedError } from "~/domain/security/errors.js";

const createLocalStorage = (initial: Record<string, any> = {}): LocalStorage.Interface => {
    const values = new Map<string, any>(Object.entries(initial));
    return {
        get: key => values.get(key),
        set: (key, value) => {
            values.set(key, value);
        },
        remove: key => {
            values.delete(key);
        },
        clear: () => values.clear(),
        keys: () => Array.from(values.keys())
    };
};

const identityDto = {
    __typename: "SecurityIdentity",
    id: "user-1",
    type: "admin",
    displayName: "User 1",
    roles: [],
    teams: [],
    permissions: [{ name: "*" }],
    profile: { firstName: "", lastName: "", email: "user-1@webiny.local" },
    currentTenant: { id: "acme", name: "Acme" },
    defaultTenant: { id: "root", name: "Root" }
};

const loginResponse = (login: { data?: any; error?: any }) => {
    return { security: { login: { data: login.data ?? null, error: login.error ?? null } } };
};

const tenantSelectionRequired = (tenants: { id: string; name: string }[]) => {
    return loginResponse({ data: { __typename: "SecurityLoginTenantSelection", tenants } });
};

describe("LogIn feature: tenant resolution", () => {
    let container: Container;
    let execute: ReturnType<typeof vi.fn>;
    let storage: LocalStorage.Interface;

    const setup = (storedTenant?: string) => {
        container = new Container();
        storage = createLocalStorage(storedTenant ? { tenantId: storedTenant } : {});
        execute = vi.fn();

        container.registerInstance(LocalStorage, storage);
        container.registerInstance(MainGraphQLClient, {
            execute
        } as unknown as MainGraphQLClient.Interface);

        TenancyFeature.register(container);
        AuthenticationContextFeature.register(container);
        IdentityContextFeature.register(container);
        LogInFeature.register(container);
    };

    const login = () => {
        const { useCase } = LogInFeature.resolve(container);
        return useCase.execute({ idTokenProvider: async () => "token" });
    };

    const currentTenant = () => TenancyFeature.resolve(container).service.getCurrentTenant();

    beforeEach(() => {
        setup();
    });

    it("logs in on the current tenant when the user has access to it", async () => {
        setup("acme");
        execute.mockResolvedValue(loginResponse({ data: identityDto }));

        const result = await login();

        expect(result.value).toEqual({ type: "loggedIn" });
        expect(currentTenant()).toBe("acme");
        expect(execute).toHaveBeenCalledTimes(1);
    });

    it("offers tenant switching only to a user with more than one tenant", async () => {
        const identity = () =>
            IdentityContextFeature.resolve(container).identityContext.getIdentity();
        const tenants = [
            { id: "acme", name: "Acme" },
            { id: "beta", name: "Beta" }
        ];

        setup("acme");
        execute.mockResolvedValue(loginResponse({ data: { ...identityDto, tenants } }));
        await login();
        expect(identity().tenants).toEqual(tenants);
        expect(identity().canSwitchTenant).toBe(true);

        setup("acme");
        execute.mockResolvedValue(
            loginResponse({ data: { ...identityDto, tenants: [tenants[0]] } })
        );
        await login();
        expect(identity().canSwitchTenant).toBe(false);

        // An API without the tenant list (before this change) offers no switching.
        setup("acme");
        execute.mockResolvedValue(loginResponse({ data: identityDto }));
        await login();
        expect(identity().tenants).toEqual([]);
        expect(identity().canSwitchTenant).toBe(false);

        // Root users open tenants through Tenant Manager, even when they have records in several.
        setup("root");
        execute.mockResolvedValue(
            loginResponse({
                data: { ...identityDto, tenants: [{ id: "root", name: "Root" }, ...tenants] }
            })
        );
        await login();
        expect(identity().canSwitchTenant).toBe(false);
    });

    it("sends a root user to root instead of the tenant picker", async () => {
        // A tenant below a child of root: the parent lookup doesn't reach the root record.
        setup("deep");
        execute.mockResolvedValue(
            tenantSelectionRequired([
                { id: "acme", name: "Acme" },
                { id: "root", name: "Root" }
            ])
        );

        const result = await login();

        expect(result.value).toEqual({ type: "switchingTenant", tenantId: "root" });
        expect(currentTenant()).toBe("root");
    });

    it("switches to the only tenant the user can access, and remembers it", async () => {
        const onChange = vi.fn();
        TenancyFeature.resolve(container).service.onTenantChange(onChange);
        execute.mockResolvedValue(tenantSelectionRequired([{ id: "acme", name: "Acme" }]));

        const result = await login();

        expect(result.value).toEqual({ type: "switchingTenant", tenantId: "acme" });
        expect(currentTenant()).toBe("acme");
        expect(storage.get("tenantId")).toBe("acme");
        // The tenancy provider reloads the app on this change.
        expect(onChange).toHaveBeenCalledWith("acme", {});
    });

    it("asks the user to pick when they can access several tenants", async () => {
        const tenants = [
            { id: "acme", name: "Acme" },
            { id: "beta", name: "Beta" }
        ];
        execute.mockResolvedValue(tenantSelectionRequired(tenants));

        const result = await login();

        expect(result.value).toEqual({ type: "selectTenant", tenants });
        expect(currentTenant()).toBe("root");
    });

    it("reports no access when the user has no tenant", async () => {
        execute.mockResolvedValue(tenantSelectionRequired([]));
        expect((await login()).value).toEqual({ type: "noTenantAccess" });

        execute.mockResolvedValue(
            loginResponse({
                error: { code: "Security/Identity/NotAuthorized", message: "Missing user profile!" }
            })
        );
        expect((await login()).value).toEqual({ type: "noTenantAccess" });
        expect(currentTenant()).toBe("root");
    });

    it("sends a user from a `?tenantId` they can't access to their own tenant", async () => {
        // The tenancy provider has already stored the `?tenantId` tenant.
        setup("beta");
        execute.mockResolvedValue(tenantSelectionRequired([{ id: "acme", name: "Acme" }]));

        const result = await login();

        expect(result.value).toEqual({ type: "switchingTenant", tenantId: "acme" });
        expect(currentTenant()).toBe("acme");
    });

    it("fails instead of switching to the tenant it's already on", async () => {
        setup("acme");
        const onChange = vi.fn();
        TenancyFeature.resolve(container).service.onTenantChange(onChange);
        execute.mockResolvedValue(tenantSelectionRequired([{ id: "acme", name: "Acme" }]));

        const result = await login();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(TenantSelectionFailedError);
        expect(result.error.is("Security/Identity/TenantSelectionFailed")).toBe(true);
        expect(onChange).not.toHaveBeenCalled();
    });

    it.each([
        ["deleted", { message: "Unable to load tenant!", code: "Tenancy/Tenant/NotFound" }],
        ["disabled", { message: "Tenant is disabled!", code: "Tenancy/Tenant/Disabled" }]
    ])("retries through root when the stored tenant is %s", async (_, requestError) => {
        setup("old-tenant");
        execute.mockRejectedValue(requestError);

        const result = await login();

        expect(result.value).toEqual({ type: "switchingTenant", tenantId: "root" });
        expect(currentTenant()).toBe("root");
    });

    it("doesn't loop when root itself can't be loaded", async () => {
        setup("root");
        execute.mockRejectedValue({
            message: "Tenant is disabled!",
            code: "Tenancy/Tenant/Disabled"
        });

        const result = await login();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Tenancy/Tenant/Disabled")).toBe(true);
        expect(currentTenant()).toBe("root");
    });

    it("fails with the API's error, code, message and data unchanged, when it isn't about the tenant", async () => {
        execute.mockResolvedValue(
            loginResponse({
                error: {
                    code: "SOMETHING",
                    message: "Something broke.",
                    data: { reason: "broken" }
                }
            })
        );

        const result = await login();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("SOMETHING")).toBe(true);
        expect(result.error.message).toBe("Something broke.");
        expect(result.error.data).toEqual({ reason: "broken" });
    });

    it("fails with the default gateway code when the request fails without a code", async () => {
        execute.mockRejectedValue(new Error("Network error: Failed to fetch"));

        const result = await login();

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Core/Error/Unknown")).toBe(true);
        expect(result.error.message).toBe("Network error: Failed to fetch");
    });

    it("fails when the user has no permissions on the tenant", async () => {
        execute.mockResolvedValue(loginResponse({ data: { ...identityDto, permissions: [] } }));

        const result = await login();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(NoPermissionsError);
        expect(result.error.is("Security/Identity/NoPermissions")).toBe(true);
        expect(result.error.message).toBe("You have no permissions on this tenant!");
    });
});
