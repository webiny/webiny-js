import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { AcquireLockFeature } from "./acquireLock/feature.js";
import { AcquireLockUseCase } from "./acquireLock/abstractions.js";
import { CheckLockStatusFeature } from "./checkLockStatus/feature.js";
import { CheckLockStatusUseCase } from "./checkLockStatus/abstractions.js";
import { ForceUnlockFeature } from "./forceUnlock/feature.js";
import { ForceUnlockUseCase } from "./forceUnlock/abstractions.js";
import { ListLockRecordsFeature } from "./listLockRecords/feature.js";
import { ListLockRecordsUseCase } from "./listLockRecords/abstractions.js";
import { ReleaseLockFeature } from "./releaseLock/feature.js";
import { ReleaseLockUseCase } from "./releaseLock/abstractions.js";

const LOCK_RECORD = { id: "lock-1", targetId: "entry-1", type: "cms" };

type Answer = { recordLocking?: Record<string, unknown>; error?: unknown };

// Answers every GraphQL request with the given `recordLocking` payload, or throws the given error.
function setup(answer: Answer) {
    const container = new Container();
    const client: MainGraphQLClient.Interface = {
        execute: async () => {
            if (answer.error) {
                throw answer.error;
            }
            return { recordLocking: answer.recordLocking } as any;
        }
    } as MainGraphQLClient.Interface;

    container.registerInstance(MainGraphQLClient, client);
    AcquireLockFeature.register(container);
    CheckLockStatusFeature.register(container);
    ForceUnlockFeature.register(container);
    ListLockRecordsFeature.register(container);
    ReleaseLockFeature.register(container);

    return {
        acquireLock: container.resolve(AcquireLockUseCase),
        checkLockStatus: container.resolve(CheckLockStatusUseCase),
        forceUnlock: container.resolve(ForceUnlockUseCase),
        listLockRecords: container.resolve(ListLockRecordsUseCase),
        releaseLock: container.resolve(ReleaseLockUseCase)
    };
}

const envelopeError = (code: string, message: string, data?: Record<string, unknown>) => ({
    data: null,
    error: { code, message, data }
});

const params = { id: "entry-1", type: "cms" };

describe("Record locking use cases", () => {
    it("AcquireLock fails with the API's code, message and data", async () => {
        const { acquireLock } = setup({
            recordLocking: {
                updateEntryLock: envelopeError(
                    "RecordLocking/Entry/AlreadyLockedError",
                    "Entry is already locked for editing.",
                    { id: "entry-1", type: "cms" }
                )
            }
        });

        const result = await acquireLock.execute(params);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        expect((error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(error.message).toBe("Entry is already locked for editing.");
        expect(error.is("RecordLocking/Entry/AlreadyLockedError")).toBe(true);
        if (error.is("RecordLocking/Entry/AlreadyLockedError")) {
            expect(error.data).toEqual({ id: "entry-1", type: "cms" });
        }
    });

    it("AcquireLock returns the lock record", async () => {
        const { acquireLock } = setup({
            recordLocking: { updateEntryLock: { data: LOCK_RECORD, error: null } }
        });

        const result = await acquireLock.execute(params);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(LOCK_RECORD);
    });

    it("CheckLockStatus fails with the API's error", async () => {
        const { checkLockStatus } = setup({
            recordLocking: {
                getLockedEntryLockRecord: envelopeError(
                    "RecordLocking/LockRecord/PersistenceError",
                    "Storage is down."
                )
            }
        });

        const result = await checkLockStatus.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("RecordLocking/LockRecord/PersistenceError")).toBe(true);
        expect(result.error.message).toBe("Storage is down.");
    });

    it("CheckLockStatus answers 'not locked' when no one else holds the lock", async () => {
        const { checkLockStatus } = setup({
            recordLocking: { getLockedEntryLockRecord: { data: null, error: null } }
        });

        const result = await checkLockStatus.execute(params);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ locked: false });
    });

    it("CheckLockStatus answers 'locked' with the other user's lock record", async () => {
        const { checkLockStatus } = setup({
            recordLocking: { getLockedEntryLockRecord: { data: LOCK_RECORD, error: null } }
        });

        const result = await checkLockStatus.execute(params);

        expect(result.value).toEqual({ locked: true, lockRecord: LOCK_RECORD });
    });

    it("ForceUnlock fails with the API's error", async () => {
        const { forceUnlock } = setup({
            recordLocking: {
                unlockEntry: envelopeError(
                    "RecordLocking/LockRecord/NotFoundError",
                    "Lock record not found."
                )
            }
        });

        const result = await forceUnlock.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("RecordLocking/LockRecord/NotFoundError")).toBe(true);
    });

    it("ReleaseLock fails with the API's code and data", async () => {
        const { releaseLock } = setup({
            recordLocking: {
                unlockEntry: envelopeError(
                    "RecordLocking/Identity/MismatchError",
                    "Identity mismatch - cannot perform action.",
                    { currentId: "a", targetId: "b" }
                )
            }
        });

        const result = await releaseLock.execute(params);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error.is("RecordLocking/Identity/MismatchError")).toBe(true);
        if (error.is("RecordLocking/Identity/MismatchError")) {
            expect(error.data).toEqual({ currentId: "a", targetId: "b" });
        }
    });

    it("ReleaseLock fails with the default code when the API answers with no record", async () => {
        const { releaseLock } = setup({
            recordLocking: { unlockEntry: { data: null, error: null } }
        });

        const result = await releaseLock.execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Failed to release lock");
    });

    it("ListLockRecords fails with the default code and the original message when the client fails", async () => {
        const { listLockRecords } = setup({ error: new Error("Network error: offline") });

        const result = await listLockRecords.execute({ where: { id_in: ["entry-1"] } });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.code).toBe("Core/Error/Unknown");
        expect(result.error.message).toBe("Network error: offline");
    });

    it("ListLockRecords returns an empty list when the API answers with no data", async () => {
        const { listLockRecords } = setup({
            recordLocking: { listLockRecords: { data: null, error: null } }
        });

        const result = await listLockRecords.execute({});

        expect(result.value).toEqual([]);
    });
});
