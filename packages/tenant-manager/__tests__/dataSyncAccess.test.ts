import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantContext } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { ResolveIdentityTenantsUseCase } from "@webiny/api-core/features/security/ResolveIdentityTenants/index.js";
import { CheckDataSyncPossibleUseCase } from "~/api/features/DataSync/abstractions.js";
import { GetDataSyncUseCase } from "~/api/features/DataSync/abstractions.js";
import { DataSyncFeature } from "~/api/features/DataSync/feature.js";
import TenantAccessImpl from "~/api/features/TenantAccess/TenantAccess.js";
import { TenantMovesRepository } from "~/api/features/TenantMove/abstractions.js";
import { createMove } from "./tenantMove/createMove.js";

interface Params {
    tenant?: string;
    anonymous?: boolean;
    permissions?: string[];
    storages?: string[];
}

const CMS_ONLY = ["cms.contentEntry"];

const setup = ({ tenant = "acme", anonymous, permissions = CMS_ONLY, storages }: Params = {}) => {
    const asked: string[] = [];
    const declared = (storages ?? ["default", "pg"]).map(id => {
        return { id, type: "postgres", retired: false };
    });
    const container = new Container();
    container.registerInstance(IdentityContext, {
        getIdentity: () => ({ isAnonymous: () => Boolean(anonymous) }),
        hasFullAccess: async () => false,
        listPermissions: async () => permissions.map(name => ({ name }))
    } as unknown as IdentityContext.Interface);
    container.registerInstance(TenantContext, {
        getTenant: () => ({ id: tenant })
    } as unknown as TenantContext.Interface);
    container.registerInstance(TenantStorages, {
        list: () => declared,
        forTenant: () => TenantStorageId.from("pg")
    } as unknown as TenantStorages.Interface);
    container.registerInstance(TenantMovesRepository, {
        getLatest: async (id: string) => {
            asked.push(id);
            return Result.ok(createMove(id));
        }
    } as unknown as TenantMovesRepository.Interface);
    container.registerInstance(GetTenantByIdUseCase, {} as GetTenantByIdUseCase.Interface);
    container.registerInstance(
        ResolveIdentityTenantsUseCase,
        {} as ResolveIdentityTenantsUseCase.Interface
    );
    container.register(TenantAccessImpl);
    DataSyncFeature.register(container);
    return {
        asked,
        get: () => container.resolve(GetDataSyncUseCase).execute(),
        isPossible: async () => {
            return (await container.resolve(CheckDataSyncPossibleUseCase).execute()).value;
        }
    };
};

describe("Tenant manager: who can ask about a tenant's data sync", () => {
    it("answers somebody without any Tenant Manager permission, only about their tenant", async () => {
        const { get, isPossible, asked } = setup();

        const { value } = await get();

        expect(Object.keys(value!).sort()).toEqual(["id", "status"]);
        expect(value!.status).toBe("running");
        expect(asked).toEqual(["acme"]);
        expect(await isPossible()).toBe(true);
    });

    it("refuses somebody who isn't signed in, or has no permission in the tenant", async () => {
        const outsiders = [{ anonymous: true }, { permissions: [] }, { permissions: ["aacl"] }];
        for (const outsider of outsiders) {
            const { get, isPossible, asked } = setup(outsider);

            expect((await get()).error.code).toBe("Security/Identity/NotAuthorized");
            expect(await isPossible()).toBe(false);
            expect(asked).toEqual([]);
        }
    });

    it("isn't possible in a project with one storage, or for root", async () => {
        expect(await setup({ storages: ["default"] }).isPossible()).toBe(false);
        expect(await setup({ tenant: "root" }).isPossible()).toBe(false);
    });

    it("looks nothing up in a project with one storage", async () => {
        const { get, asked } = setup({ storages: ["pg"] });
        expect((await get()).value).toBeNull();
        expect(asked).toEqual([]);
    });
});
