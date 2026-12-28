import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { GetTenantByIdUseCase as GetCoreTenantUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { ChangeTenantStorageUseCase } from "@webiny/api-core/features/tenancy/ChangeTenantStorage/index.js";
import { TenantStoragesImpl } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorages.js";
import { TenantMoveTargetError } from "~/api/domain/errors.js";
import { StorageCopy } from "~/api/domain/StorageCopy.js";
import { GetTenantByIdUseCase } from "~/api/features/GetTenantById/abstractions.js";
import { MoveTargetChecker } from "~/api/features/StorageCopy/abstractions.js";
import { StorageCopiesRepository } from "~/api/features/StorageCopy/abstractions.js";
import { SwitchTenantStorageUseCase } from "~/api/features/StorageCopy/abstractions.js";
import { StorageCopiesRepository as RepositoryImpl } from "~/api/features/StorageCopy/StorageCopiesRepository.js";
import { SwitchTenantStorageUseCase as UseCaseImpl } from "~/api/features/StorageCopy/SwitchTenantStorageUseCase.js";
import { TenantAccess } from "~/api/features/TenantAccess/abstractions.js";
import { UpdateTenantUseCase } from "~/api/features/UpdateTenant/abstractions.js";
import { Tenant } from "~/shared/Tenant.js";
import { createMemoryStore } from "./createMemoryStore.js";

const tenantId = "acme";
const NOT_USABLE = "TenantManager/StorageCopy/NotUsable";
const report = { unrecognised: { count: 0, examples: [] }, missingModels: [] };

describe("Tenant manager: switching a tenant to its copy", () => {
    /* What the tenant's own record and its entry name. */
    let recorded: string;
    let inEntry: string;
    let color: string;
    let broken: "record" | "entry" | "target" | null;
    /* Someone else's edit, saved right after the tenant's own record was changed. */
    let editMeanwhile: () => void;
    let memory: ReturnType<typeof createMemoryStore>;
    let copies: StorageCopiesRepository.Interface;
    let switchStorage: SwitchTenantStorageUseCase.Interface;
    let copy: StorageCopy;

    const newCopy = () => StorageCopy.start({ tenantId, source: "default", target: "pg" });
    const run = () => switchStorage.execute({ tenantId, copyId: copy.id });

    beforeEach(async () => {
        recorded = "default";
        inEntry = "default";
        color = "red";
        broken = null;
        editMeanwhile = () => {};
        memory = createMemoryStore();
        const offline = new Error("The database is offline.");

        const container = new Container();
        container.registerInstance(GlobalKeyValueStore, memory.store);
        container.registerInstance(TenantAccess, {
            canMoveTenants: async () => Result.ok()
        } as unknown as TenantAccess.Interface);
        // As on DynamoDB: a request reads an entry once, until it changes the entry itself.
        let read: Tenant | undefined;
        container.registerInstance(GetTenantByIdUseCase, {
            execute: async (id: string) => {
                const extensions = { storage: inEntry, color };
                read ??= Tenant.from({ id, values: { extensions } as any });
                return Result.ok(read);
            }
        });
        container.registerInstance(GetCoreTenantUseCase, {
            execute: async (id: string) => Result.ok({ id, settings: { storage: recorded } })
        } as unknown as GetCoreTenantUseCase.Interface);
        container.registerInstance(TenantStorages, new TenantStoragesImpl([]));
        container.registerInstance(MoveTargetChecker, {
            check: async (_, storage) => {
                return broken === "target"
                    ? Result.fail(TenantMoveTargetError.retired(storage))
                    : Result.ok();
            }
        });
        container.registerInstance(ChangeTenantStorageUseCase, {
            execute: async ({ storage }) => {
                if (broken === "record") {
                    return Result.fail(offline as any);
                }
                recorded = storage;
                editMeanwhile();
                return Result.ok({} as any);
            }
        });
        container.registerInstance(UpdateTenantUseCase, {
            execute: async (_, { extensions }) => {
                if (broken === "entry") {
                    return Result.fail(offline as any);
                }
                inEntry = extensions!.storage!;
                color = (extensions as unknown as { color: string }).color;
                read = undefined;
                return Result.ok({} as any);
            }
        });
        container.register(RepositoryImpl).inSingletonScope();
        container.register(UseCaseImpl);
        copies = container.resolve(StorageCopiesRepository);
        switchStorage = container.resolve(SwitchTenantStorageUseCase);

        copy = newCopy();
        await copies.start(copy, null);
        await copies.finish(copy.complete(report));
    });

    it("changes where it runs and what its entry says, once", async () => {
        const switched = await run();

        expect(switched.value).toMatchObject({ id: copy.id, status: "switched" });
        expect([recorded, inEntry, color]).toEqual(["pg", "pg", "red"]);
        expect((await run()).error.code).toBe(NOT_USABLE);
    });

    it("keeps an edit of the tenant's entry that was saved during the switch", async () => {
        editMeanwhile = () => (color = "blue");

        expect((await run()).isOk()).toBe(true);

        expect([inEntry, color]).toEqual(["pg", "blue"]);
    });

    it.each(["record", "entry"] as const)(
        "can be repeated when it failed halfway, and no copy starts in between: %s",
        async step => {
            broken = step;
            const { error } = await run();
            expect(error.code).toBe("TenantManager/Tenant/NotSwitched");
            expect(error.message).toContain("Switch it again to finish: The database is offline.");
            expect(recorded).toBe(step === "record" ? "default" : "pg");
            const latest = (await copies.getLatest(tenantId)).value!;
            expect(latest.isBeingSwitched(new Date())).toBe(true);

            broken = null;
            expect((await run()).isOk()).toBe(true);
            expect([recorded, inEntry]).toEqual(["pg", "pg"]);
        }
    );

    it("finishes a switch that crashed before it was noted", async () => {
        memory.broken.writesTo = "storageCopies:";
        expect((await run()).error.code).toBe("TenantManager/Tenant/NotSwitched");
        memory.broken.writesTo = "";
        // The storage it's on now can no longer be moved to, but it's there already.
        broken = "target";

        expect((await run()).value.status).toBe("switched");
    });

    it("isn't possible to any copy but the latest one that is verified", async () => {
        const replacing = newCopy();
        await copies.start(replacing, (await copies.getLatest(tenantId)).value);

        expect((await run()).error.code).toBe("TenantManager/StorageCopy/Running");
        const toOld = () => switchStorage.execute({ tenantId, copyId: replacing.id });
        expect((await toOld()).error.code).toBe("TenantManager/StorageCopy/Running");

        await copies.finish(replacing.fail(new Error("It differs.")));
        expect((await run()).error.message).toContain("isn't the latest copy");
        expect((await toOld()).error.message).toContain("didn't finish");
        expect([recorded, inEntry]).toEqual(["default", "default"]);
    });

    it("isn't possible to a storage that was retired after the copy", async () => {
        broken = "target";
        expect((await run()).error.code).toBe("TenantManager/Storage/NotMoveTarget");
        expect(recorded).toBe("default");
        // Nothing has started, so a new copy can.
        const latest = (await copies.getLatest(tenantId)).value!;
        expect(latest.isBeingSwitched(new Date())).toBe(false);
    });

    it("isn't possible when the tenant runs on neither of the copy's storages", async () => {
        recorded = "elsewhere";
        expect((await run()).error.message).toContain("no longer runs on the storage");
        expect(recorded).toBe("elsewhere");
    });
});
