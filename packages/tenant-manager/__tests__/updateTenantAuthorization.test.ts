import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import { GetTenantByIdUseCase } from "~/api/features/GetTenantById/abstractions.js";
import { TenantAccess } from "~/api/features/TenantAccess/abstractions.js";
import { UpdateTenantRepository } from "~/api/features/UpdateTenant/abstractions.js";
import { UpdateTenantUseCase } from "~/api/features/UpdateTenant/abstractions.js";
import UpdateTenantUseCaseImpl from "~/api/features/UpdateTenant/UpdateTenantUseCase.js";
import { Tenant } from "~/shared/Tenant.js";

const tenantEntry = Tenant.from({
    id: "acme",
    values: {
        name: "Acme",
        description: "",
        isInstalled: true,
        status: "enabled",
        parent: "root",
        extensions: {}
    }
});

/**
 * The use case checks the caller in the caller's own scope, and only then switches to root's
 * scope, where every tenant's entry lives, to run the repository without authorization.
 */
const setup = (params: { hasTenantManager: boolean }) => {
    const calls: string[] = [];
    let authorizationEnabled = true;

    const identityContext = {
        withoutAuthorization: async <T>(cb: () => Promise<T>) => {
            authorizationEnabled = false;
            try {
                return await cb();
            } finally {
                authorizationEnabled = true;
            }
        }
    };

    const repository = {
        execute: async (id: string) => {
            calls.push(`repository:${id}:authorization=${authorizationEnabled}`);
            return Result.ok(tenantEntry);
        }
    };

    const container = new Container();
    container.registerInstance(IdentityContext, identityContext as any);
    container.registerInstance(TenantAccess, {
        canCreate: async () => {
            calls.push("canCreate");
            return params.hasTenantManager ? Result.ok() : Result.fail(new NotAuthorizedError());
        },
        canManageEntry: async () => {
            calls.push("canManageEntry");
            return Result.ok();
        }
    } as any);
    container.registerInstance(GetTenantByIdUseCase, {
        execute: async (id: string) => {
            calls.push(`getTenantById:${id}`);
            return Result.ok(tenantEntry);
        }
    } as any);
    container.registerInstance(TenantScopes, {
        withRootTenant: async <T>(cb: (scope: unknown) => Promise<T>) => {
            calls.push("withRootTenant");
            return cb({
                resolve: (abstraction: unknown) => {
                    if (abstraction !== UpdateTenantRepository) {
                        throw new Error("Unexpected resolve in root's scope.");
                    }
                    return repository;
                }
            });
        }
    } as any);
    container.register(UpdateTenantUseCaseImpl);

    return { calls, useCase: container.resolve(UpdateTenantUseCase) };
};

describe("Tenant manager: updating a tenant", () => {
    it("refuses a caller without the Tenant Manager permission before reading the entry", async () => {
        const { calls, useCase } = setup({ hasTenantManager: false });

        const result = await useCase.execute("acme", { name: "Renamed" });

        expect(result.isFail()).toBe(true);
        expect(result.isFail() && result.error).toBeInstanceOf(NotAuthorizedError);
        expect(calls).toEqual(["canCreate"]);
    });

    it("updates the entry in root's scope without authorization, after the checks", async () => {
        const { calls, useCase } = setup({ hasTenantManager: true });

        const result = await useCase.execute("acme", { name: "Renamed" });

        expect(result.isOk()).toBe(true);
        expect(calls).toEqual([
            "canCreate",
            "getTenantById:acme",
            "canManageEntry",
            "withRootTenant",
            "repository:acme:authorization=false"
        ]);
    });
});
