import { DomainError } from "@webiny/feature/admin";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { AcquireLockUseCase } from "~/features/acquireLock/abstractions.js";
import { CheckLockStatusUseCase } from "~/features/checkLockStatus/abstractions.js";
import { ReleaseLockUseCase } from "~/features/releaseLock/abstractions.js";
import { ForceUnlockUseCase } from "~/features/forceUnlock/abstractions.js";
import { RecordLockingPresenter as Abstraction } from "./abstractions.js";
import { RecordLockingPresenter } from "./RecordLockingPresenter.js";

const LOCK_RECORD = { id: "lock-1", targetId: "entry-1" };

describe("RecordLockingPresenter", () => {
    let presenter: Abstraction.Interface;
    let acquire: Mock;
    let checkStatus: Mock;
    let release: Mock;
    let forceUnlock: Mock;
    let windowTarget: EventTarget;

    beforeEach(() => {
        windowTarget = new EventTarget();
        vi.stubGlobal("window", windowTarget);

        acquire = vi.fn(async () => Result.ok(LOCK_RECORD));
        checkStatus = vi.fn(async () => Result.ok({ locked: false }));
        release = vi.fn(async () => Result.ok(LOCK_RECORD));

        const container = new Container();
        container.registerInstance(AcquireLockUseCase, {
            execute: acquire
        } as unknown as AcquireLockUseCase.Interface);
        container.registerInstance(CheckLockStatusUseCase, {
            execute: checkStatus
        } as unknown as CheckLockStatusUseCase.Interface);
        container.registerInstance(ReleaseLockUseCase, {
            execute: release
        } as unknown as ReleaseLockUseCase.Interface);
        forceUnlock = vi.fn(async () => Result.ok(LOCK_RECORD));
        container.registerInstance(ForceUnlockUseCase, {
            execute: forceUnlock
        } as unknown as ForceUnlockUseCase.Interface);
        container.registerInstance(IdentityContext, {
            getIdentity: () => ({ getPermission: () => undefined })
        } as unknown as IdentityContext.Interface);
        container.register(RecordLockingPresenter).inSingletonScope();

        presenter = container.resolve(Abstraction);
    });

    afterEach(() => {
        presenter.dispose();
        vi.unstubAllGlobals();
    });

    describe("release", () => {
        it("should release the lock once and clear state, so dispose sends no second unlock", async () => {
            await presenter.init("entry-1", "cms");
            expect(presenter.vm.status).toBe("acquired");

            await presenter.release();

            expect(release).toHaveBeenCalledTimes(1);
            expect(release).toHaveBeenCalledWith({ id: "entry-1", type: "cms" });
            expect(presenter.vm.status).toBeNull();
            expect(presenter.vm.lockRecord).toBeNull();

            presenter.dispose();
            expect(release).toHaveBeenCalledTimes(1);
        });

        it("should be a no-op when the lock is not acquired", async () => {
            await presenter.release();
            expect(release).not.toHaveBeenCalled();

            checkStatus.mockResolvedValueOnce(Result.ok({ locked: true, lockRecord: LOCK_RECORD }));
            await presenter.init("entry-1", "cms");
            expect(presenter.vm.status).toBe("locked");

            await presenter.release();
            expect(release).not.toHaveBeenCalled();
        });
    });

    describe("failures", () => {
        it("should show the error status when checking the lock fails", async () => {
            checkStatus.mockResolvedValueOnce(
                Result.fail(
                    new DomainError({
                        code: "Security/Identity/NotAuthorized",
                        message: "Not authorized!"
                    })
                )
            );

            await presenter.init("entry-1", "cms");

            expect(presenter.vm.status).toBe("error");
            expect(acquire).not.toHaveBeenCalled();
        });

        it("should show the error status when acquiring the lock fails", async () => {
            acquire.mockResolvedValueOnce(
                Result.fail(
                    new DomainError({
                        code: "RecordLocking/Entry/AlreadyLockedError",
                        message: "Entry is already locked for editing.",
                        data: { id: "entry-1", type: "cms" }
                    })
                )
            );

            await presenter.init("entry-1", "cms");

            expect(presenter.vm.status).toBe("error");
            expect(presenter.vm.lockRecord).toBeNull();
        });

        it("should reject release() with the use case's error", async () => {
            await presenter.init("entry-1", "cms");
            const error = new DomainError({
                code: "RecordLocking/Entry/UnlockError",
                message: "Could not unlock entry."
            });
            release.mockResolvedValueOnce(Result.fail(error));

            await expect(presenter.release()).rejects.toBe(error);
        });

        it("should return false from forceUnlock() when the unlock fails, and stay locked", async () => {
            checkStatus.mockResolvedValueOnce(Result.ok({ locked: true, lockRecord: LOCK_RECORD }));
            await presenter.init("entry-1", "cms");
            forceUnlock.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Failed to force unlock" }))
            );

            await expect(presenter.forceUnlock()).resolves.toBe(false);

            expect(presenter.vm.status).toBe("locked");
            expect(acquire).not.toHaveBeenCalled();
        });

        it("should take the lock after a successful forceUnlock()", async () => {
            checkStatus.mockResolvedValueOnce(Result.ok({ locked: true, lockRecord: LOCK_RECORD }));
            await presenter.init("entry-1", "cms");

            await expect(presenter.forceUnlock()).resolves.toBe(true);

            expect(forceUnlock).toHaveBeenCalledWith({ id: "entry-1", type: "cms" });
            expect(presenter.vm.status).toBe("acquired");
        });
    });

    describe("pagehide", () => {
        it("should send a keepalive unlock and keep the acquired state", async () => {
            await presenter.init("entry-1", "cms");

            windowTarget.dispatchEvent(new Event("pagehide"));

            expect(release).toHaveBeenCalledTimes(1);
            expect(release).toHaveBeenCalledWith({ id: "entry-1", type: "cms", keepalive: true });
            expect(presenter.vm.status).toBe("acquired");
        });

        it("should send nothing after dispose", async () => {
            await presenter.init("entry-1", "cms");
            presenter.dispose();
            release.mockClear();

            windowTarget.dispatchEvent(new Event("pagehide"));

            expect(release).not.toHaveBeenCalled();
        });

        it("should send nothing when the lock is not acquired", async () => {
            checkStatus.mockResolvedValueOnce(Result.ok({ locked: true, lockRecord: LOCK_RECORD }));
            await presenter.init("entry-1", "cms");

            windowTarget.dispatchEvent(new Event("pagehide"));

            expect(release).not.toHaveBeenCalled();
        });
    });

    describe("heartbeat", () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it("should keep the lock and beat again when a heartbeat does not get through", async () => {
            await presenter.init("entry-1", "cms");
            acquire.mockResolvedValueOnce(
                Result.fail(DomainError.from(new TypeError("Failed to fetch")))
            );

            await vi.advanceTimersByTimeAsync(20_000);
            expect(presenter.vm.status).toBe("acquired");
            expect(presenter.vm.canEdit).toBe(true);

            await vi.advanceTimersByTimeAsync(20_000);
            // One call from init(), one failed beat, one beat after it.
            expect(acquire).toHaveBeenCalledTimes(3);
            expect(presenter.vm.status).toBe("acquired");
        });

        it("should stop and show the error status once the lock expired without a beat", async () => {
            const expiresOn = new Date(Date.now() + 60_000).toISOString();
            acquire.mockResolvedValueOnce(Result.ok({ ...LOCK_RECORD, expiresOn }));
            await presenter.init("entry-1", "cms");
            acquire.mockResolvedValue(
                Result.fail(DomainError.from(new TypeError("Failed to fetch")))
            );

            await vi.advanceTimersByTimeAsync(40_000);
            expect(presenter.vm.status).toBe("acquired");

            await vi.advanceTimersByTimeAsync(20_000);
            expect(presenter.vm.status).toBe("error");
            expect(presenter.vm.canEdit).toBe(false);
        });

        it("should stop and show the error status when someone else holds the lock", async () => {
            await presenter.init("entry-1", "cms");
            acquire.mockResolvedValueOnce(
                Result.fail(
                    new DomainError({
                        code: "RecordLocking/Entry/AlreadyLockedError",
                        message: "Entry is already locked for editing."
                    })
                )
            );

            await vi.advanceTimersByTimeAsync(20_000);
            expect(presenter.vm.status).toBe("error");

            await vi.advanceTimersByTimeAsync(20_000);
            expect(acquire).toHaveBeenCalledTimes(2);
        });
    });
});
