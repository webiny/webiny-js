import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { StorageCopy } from "~/api/domain/StorageCopy.js";
import { ListStorageCopiesUseCase } from "~/api/features/StorageCopy/abstractions.js";
import { StorageCopiesRepository } from "~/api/features/StorageCopy/abstractions.js";
import { ListStorageCopiesUseCase as UseCaseImpl } from "~/api/features/StorageCopy/ListStorageCopiesUseCase.js";
import { StorageCopiesRepository as RepositoryImpl } from "~/api/features/StorageCopy/StorageCopiesRepository.js";
import { TenantAccess } from "~/api/features/TenantAccess/abstractions.js";
import { createMemoryStore } from "./createMemoryStore.js";

describe("Tenant manager: listing the copies of tenants", () => {
    let listCopies: ListStorageCopiesUseCase.Interface;

    beforeEach(async () => {
        const container = new Container();
        container.registerInstance(GlobalKeyValueStore, createMemoryStore().store);
        container.registerInstance(TenantAccess, {
            canMoveTenants: async () => Result.ok()
        } as unknown as TenantAccess.Interface);
        container.register(RepositoryImpl).inSingletonScope();
        container.register(UseCaseImpl);
        listCopies = container.resolve(ListStorageCopiesUseCase);

        const copies = container.resolve(StorageCopiesRepository);
        for (const tenantId of ["acme", "other"]) {
            await copies.start(
                StorageCopy.start({ tenantId, source: "default", target: "pg" }),
                null
            );
        }
    });

    it("answers with each asked tenant's copy once", async () => {
        const listed = await listCopies.execute({ tenantIds: ["acme", "never-copied", "acme"] });

        expect(listed.value.map(copy => copy.tenantId)).toEqual(["acme"]);
    });

    it("takes 100 tenants at most", async () => {
        const tenantIds = Array.from({ length: 101 }, (_, index) => `tenant-${index}`);

        expect((await listCopies.execute({ tenantIds: tenantIds.slice(1) })).isOk()).toBe(true);
        expect((await listCopies.execute({ tenantIds })).error.code).toBe(
            "TenantManager/StorageCopy/TooManyRequested"
        );
    });
});
