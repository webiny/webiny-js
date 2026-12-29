import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { CatchUpProgress } from "@webiny/api-core/domain/tenancy/CatchUpProgress.js";
import type { CatchUpWait } from "@webiny/api-core/domain/tenancy/CatchUpWait.js";
import { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";
import { CatchUpProgressPersistenceError } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { CatchUpProgressRepository } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { TaskNotFoundError } from "~/api/domain/errors.js";
import { GetTaskUseCase } from "~/api/features/GetTask/index.js";
import { MovedTaskGateFeature } from "~/api/features/MovedTaskGate/feature.js";
import { MovedTaskGate } from "~/api/features/MovedTaskGate/index.js";

const HOUR = 3_600_000;
const move = { copyId: "copy", source: "old", target: "new" };

describe("MovedTaskGate", () => {
    let container: Container;
    let progress: CatchUpProgress | null;
    let waits: Map<string, CatchUpWait>;
    let isOnOldStorage: boolean;
    /* When the task on the new storage was created. `null` when it isn't there. */
    let createdOn: Date | null;
    let isOldStorageOffline: boolean;
    let isRootOffline: boolean;
    let canMoveTenants: boolean;
    let runsOn: string;

    const ask = () => {
        const tenant = { id: "acme" };
        container.registerInstance(TenantScope, {
            tenant,
            storage: runsOn
        } as TenantScope.Interface);
        return container.resolve(MovedTaskGate).getSecondsToWait("task");
    };
    /* A round that started this long from now. */
    const finishRound = (inMs: number) => {
        const startedOn = new Date(Date.now() + inMs);
        progress = progress!.startRound(startedOn, false).finishRound(startedOn, {});
    };

    beforeEach(() => {
        progress = CatchUpProgress.begin(move);
        waits = new Map();
        isOnOldStorage = true;
        createdOn = new Date(Date.now() - HOUR);
        isOldStorageOffline = false;
        isRootOffline = false;
        canMoveTenants = true;
        runsOn = "new";

        container = new Container();
        container.registerInstance(Logger, new NullLogger());
        container.registerInstance(TenantStorages, {
            canMoveTenants: () => canMoveTenants
        } as TenantStorages.Interface);
        container.registerInstance(CatchUpProgressRepository, {
            get: async () => {
                return isRootOffline
                    ? Result.fail(new CatchUpProgressPersistenceError(new Error("offline")))
                    : Result.ok(progress);
            },
            getWait: async (_: unknown, workId: string) => Result.ok(waits.get(workId) ?? null),
            saveWait: async (_: unknown, workId: string, wait: CatchUpWait) => {
                waits.set(workId, wait);
                return Result.ok();
            }
        } as unknown as CatchUpProgressRepository.Interface);
        const createScope = (task: { createdOn: string } | null) => {
            const scope = new Container();
            scope.registerInstance(GetTaskUseCase, {
                execute: async () => {
                    return task ? Result.ok(task) : Result.fail(new TaskNotFoundError());
                }
            } as unknown as GetTaskUseCase.Interface);
            return scope;
        };
        container.registerInstance(TenantScopes, {
            withTenant: async (_: unknown, cb: any, { storage }: { storage: string }) => {
                if (storage === "new") {
                    return cb(createScope(createdOn && { createdOn: createdOn.toISOString() }));
                }
                if (isOldStorageOffline) {
                    throw new Error("offline");
                }
                return cb(createScope(isOnOldStorage ? { createdOn: "" } : null));
            }
        } as unknown as TenantScopes.Interface);
        MovedTaskGateFeature.register(container);
    });

    it("holds back a task from the old storage until a round that started after its last run", async () => {
        finishRound(-HOUR);
        expect(await ask()).toBe(10);
        expect(await ask()).toBe(10);

        finishRound(HOUR);
        expect(await ask()).toBeNull();
        // Its later runs don't wait, also when it's gone from the old storage.
        isOnOldStorage = false;
        expect(await ask()).toBeNull();
    });

    it("holds back a task that the old storage has deleted, until a round could delete it here", async () => {
        isOnOldStorage = false;
        expect(await ask()).toBe(10);
        // Its last run on the old storage can have ended after this round read it.
        finishRound(0);
        expect(await ask()).toBe(10);
        finishRound(HOUR);
        expect(await ask()).toBeNull();
    });

    it("holds back a task that was created on the old storage while the switch was slow", async () => {
        isOnOldStorage = false;
        // A minute after `begin`, and before the tenant ran on the new storage.
        createdOn = new Date(Date.now() + 60_000);
        expect(await ask()).toBe(10);
        finishRound(HOUR);
        expect(await ask()).toBeNull();
    });

    it("lets a task run that was created on the new storage", async () => {
        finishRound(0);
        isOnOldStorage = false;
        createdOn = new Date(Date.now() + 10_000);
        expect(await ask()).toBeNull();
        expect(waits.size).toBe(0);
    });

    it("lets a task run that no storage has, so that the run says so", async () => {
        isOnOldStorage = false;
        createdOn = null;
        expect(await ask()).toBeNull();
        expect(waits.size).toBe(0);
    });

    it("lets every task run while its tenant isn't catching up", async () => {
        runsOn = "old";
        expect(await ask()).toBeNull();
        runsOn = "new";
        progress = null;
        expect(await ask()).toBeNull();
        expect(waits.size).toBe(0);
    });

    it("asks nothing in a project with one storage", async () => {
        canMoveTenants = false;
        isRootOffline = true;
        expect(await ask()).toBeNull();
    });

    it("holds a task back while it can't tell, and starts no wait then", async () => {
        isRootOffline = true;
        expect(await ask()).toBe(30);
        isRootOffline = false;
        isOldStorageOffline = true;
        expect(await ask()).toBe(30);
        expect(waits.size).toBe(0);
    });
});
