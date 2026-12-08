import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { getStorageOps } from "@webiny/api-core/testing/environment.js";
import { License } from "@webiny/wcp";
import { registerApiCoreStorageOperations } from "@webiny/api-core";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";
import { ApiCoreFeature } from "@webiny/api-core/ApiCoreFeature.js";
import { RootTenantValue } from "@webiny/api-core/domain/tenancy/RootTenantValue.js";
import { Authorizer } from "@webiny/api-core/features/security/authorization/Authorizer/index.js";
import { AuthenticatedIdentity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { CreateUserUseCase as CoreCreateUserUseCase } from "@webiny/api-core/features/users/CreateUser/index.js";
import { CreateRoleUseCase } from "@webiny/api-core/features/security/roles/CreateRole/index.js";
import type { ApiCoreStorageOperationsBuilder } from "@webiny/api-core/types/core.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { CognitoApiFeature } from "~/api/CognitoApiFeature.js";
import { CreateUserUseCase } from "~/api/features/CreateUser/index.js";
import { LinkUserUseCase } from "~/api/features/LinkUser/index.js";
import { ResetUserMfaUseCase } from "~/api/features/ResetUserMfa/index.js";
import { CognitoService } from "~/api/features/CognitoService/index.js";
import { adminUsers } from "~tests/mocks/users.js";
import { MockCognitoService } from "./mocks/MockCognitoService.js";
import { MockAuthorizer } from "./mocks/MockAuthorizer.js";

const acme = { id: "acme", name: "Acme", isInstalled: true } as Tenant;

describe("Admin Users (Cognito): resetting a user's MFA", () => {
    /** The container of the tenant the test is in: one per tenant, on the same storage. */
    let container: Container;
    let containers: Map<string, Container>;
    let identity: AuthenticatedIdentity | undefined;
    let mockCognitoService: MockCognitoService;
    let mockAuthorizer: MockAuthorizer;

    const createTenantContainer = (tenant: Tenant) => {
        const tenantContainer = new Container();
        const apiCoreStorage = getStorageOps<ApiCoreStorageOperationsBuilder>("apiCore");
        const testLicense = License.fromLicenseDto(createTestWcpLicense());

        registerApiCoreStorageOperations(tenantContainer, apiCoreStorage.storageOperations);
        tenantContainer.registerInstance(Logger, new NullLogger());
        ApiCoreFeature.register(tenantContainer, { wcpLicense: testLicense });
        tenantContainer.registerInstance(Authorizer, mockAuthorizer);
        tenantContainer.resolve(TenantContext).setTenant(tenant);
        tenantContainer.registerInstance(CognitoService, mockCognitoService);
        CognitoApiFeature.register(tenantContainer);
        return tenantContainer;
    };

    /** Continues in `tenant`'s container, as the signed-in identity. */
    const inTenant = (tenant: Tenant) => {
        let next = containers.get(tenant.id);
        if (!next) {
            next = createTenantContainer(tenant);
            containers.set(tenant.id, next);
        }
        container = next;
        if (identity) {
            container.resolve(IdentityContext).setIdentity(identity);
        }
    };

    const signInAs = (id: string) => {
        identity = new AuthenticatedIdentity({ id, displayName: id, type: "admin" });
        container.resolve(IdentityContext).setIdentity(identity);
    };

    const resetMfa = (id: string) => container.resolve(ResetUserMfaUseCase).execute(id);

    const createUser = async () => {
        const result = await container.resolve(CreateUserUseCase).execute(adminUsers.userA);
        expect(result.isOk()).toBe(true);
        return result.value!;
    };

    beforeEach(async () => {
        containers = new Map();
        identity = undefined;
        mockAuthorizer = new MockAuthorizer();
        mockCognitoService = new MockCognitoService();

        inTenant(RootTenantValue.create());
    });

    it("deletes the TOTP software token of the user's Cognito account", async () => {
        const user = await createUser();
        const resetMfaSpy = vi.spyOn(mockCognitoService, "resetMfa");

        signInAs("root-admin");
        const result = await resetMfa(user.id);

        expect(result.isOk()).toBe(true);
        expect(resetMfaSpy).toHaveBeenCalledWith(adminUsers.userA.email);
        expect(mockCognitoService.getMfaResets(adminUsers.userA.email)).toBe(1);
    });

    it("refuses a federated user, whose identity provider manages their MFA", async () => {
        const externalResult = await container.resolve(CoreCreateUserUseCase).execute({
            id: "federated-user",
            email: "federated@example.com",
            firstName: "Federated",
            lastName: "User",
            external: true
        });
        expect(externalResult.isOk()).toBe(true);
        const resetMfaSpy = vi.spyOn(mockCognitoService, "resetMfa");

        const result = await resetMfa("federated-user");

        expect(result.isFail()).toBe(true);
        expect(result.error?.code).toBe("Cognito/User/External");
        expect(resetMfaSpy).not.toHaveBeenCalled();
    });

    it("refuses an administrator without permission to manage users", async () => {
        const user = await createUser();
        vi.spyOn(container.resolve(IdentityContext), "getPermission").mockResolvedValue(null);
        const resetMfaSpy = vi.spyOn(mockCognitoService, "resetMfa");

        const result = await resetMfa(user.id);

        expect(result.isFail()).toBe(true);
        expect(result.error?.code).toBe("Security/AdminUser/NotAuthorized");
        expect(resetMfaSpy).not.toHaveBeenCalled();
    });

    it("refuses an administrator with less access than the user", async () => {
        const role = await container.resolve(CreateRoleUseCase).execute({
            name: "Full Access",
            slug: "full-access",
            description: "",
            permissions: [{ name: "*" }]
        });
        expect(role.isOk()).toBe(true);
        const created = await container
            .resolve(CreateUserUseCase)
            .execute({ ...adminUsers.userA, roles: [role.value!.id] });
        expect(created.isOk()).toBe(true);
        const resetMfaSpy = vi.spyOn(mockCognitoService, "resetMfa");

        vi.spyOn(mockAuthorizer, "authorize").mockResolvedValue([{ name: "adminUsers.user" }]);
        // Setting the identity also clears the permissions cache.
        signInAs("limited-admin");

        const result = await resetMfa(created.value!.id);

        expect(result.isFail()).toBe(true);
        expect(result.error?.code).toBe("Security/AdminUser/NotAuthorized");
        expect(resetMfaSpy).not.toHaveBeenCalled();
    });

    it("lets a limited administrator reset the MFA of a user without more access", async () => {
        const user = await createUser();
        const resetMfaSpy = vi.spyOn(mockCognitoService, "resetMfa");

        vi.spyOn(mockAuthorizer, "authorize").mockResolvedValue([{ name: "adminUsers.user" }]);
        signInAs("limited-admin");

        const result = await resetMfa(user.id);

        expect(result.isOk()).toBe(true);
        expect(resetMfaSpy).toHaveBeenCalledTimes(1);
    });

    it("refuses a user this tenant doesn't have", async () => {
        const user = await createUser();
        const resetMfaSpy = vi.spyOn(mockCognitoService, "resetMfa");

        inTenant(acme);
        const result = await resetMfa(user.id);

        expect(result.isFail()).toBe(true);
        expect(result.error?.code).toBe("Security/AdminUser/NotFound");
        expect(resetMfaSpy).not.toHaveBeenCalled();
    });

    it("reports Cognito's error when the reset fails", async () => {
        const user = await createUser();
        mockCognitoService.setShouldThrowError(new Error("User has no software token."));

        const result = await resetMfa(user.id);

        expect(result.isFail()).toBe(true);
        expect(result.error?.code).toBe("Cognito/User/ResetMfa");
        expect(result.error?.message).toContain("User has no software token.");
    });

    it("lets an administrator of another of the person's tenants reset a shared account", async () => {
        const rootUser = await createUser();
        inTenant(acme);
        const linkResult = await container
            .resolve(LinkUserUseCase)
            .execute({ email: adminUsers.userA.email });
        expect(linkResult.isOk()).toBe(true);

        signInAs("acme-admin");
        const result = await resetMfa(rootUser.id);

        expect(result.isOk()).toBe(true);
        expect(mockCognitoService.getMfaResets(adminUsers.userA.email)).toBe(1);
    });
});
