import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageReadiness } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageNotReadyError } from "@webiny/api-core/features/tenancy/TenantStorageReadiness/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { MoveTargetChecker as Abstraction } from "~/api/features/TenantMove/abstractions.js";
import { MoveTargetChecker } from "~/api/features/TenantMove/MoveTargetChecker.js";

const STORAGES = [
    { id: "default", type: "postgres", retired: false },
    { id: "pg", type: "postgres", retired: false },
    { id: "retired-pg", type: "postgres", retired: true }
];

describe("Tenant manager: whether a storage can take a tenant", () => {
    const check = (storage: string, ready: TenantStorageReadiness.Interface["check"]) => {
        const container = new Container();
        container.registerInstance(TenantStorages, {
            get: (id: string) => STORAGES.find(storage => storage.id === id),
            forTenant: () => TenantStorageId.from("default")
        } as unknown as TenantStorages.Interface);
        container.registerInstance(TenantScopes, {
            withTenant: async (_: Tenant, cb: (scope: Container) => unknown) => cb(container)
        } as unknown as TenantScopes.Interface);
        container.registerInstance(TenantStorageReadiness, { check: ready });
        container.register(MoveTargetChecker);
        return container.resolve(Abstraction).check({ id: "acme" } as Tenant, storage);
    };
    const isReady = async () => Result.ok();

    it("takes one that is ready", async () => {
        expect((await check("pg", isReady)).isOk()).toBe(true);
    });

    it("can pass when the storage doesn't answer", async () => {
        const unreachable = TenantStorageNotReadyError.unreachable("it is down.");
        const answers = [
            async () => Result.fail(unreachable),
            async () => {
                throw new Error("it is down.");
            }
        ];
        for (const answer of answers) {
            const { error } = await check("pg", answer);
            expect(error.message).toContain("it is down.");
            expect(error.canPass).toBe(true);
        }
    });

    it("can't pass when somebody has to change something first", async () => {
        const notSetUp = TenantStorageNotReadyError.notSetUp("a table is missing.");
        const { error } = await check("pg", async () => Result.fail(notSetUp));
        expect(error.message).toContain("a table is missing.");
        expect(error.canPass).toBe(false);

        for (const storage of ["nope", "default", "retired-pg"]) {
            expect((await check(storage, isReady)).error.canPass).toBe(false);
        }
    });
});
