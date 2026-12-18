import { computed, makeAutoObservable, runInAction } from "mobx";
import { parseIdentifier } from "@webiny/utils";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { AcquireLockUseCase } from "~/features/acquireLock/abstractions.js";
import { CheckLockStatusUseCase } from "~/features/checkLockStatus/abstractions.js";
import { ReleaseLockUseCase } from "~/features/releaseLock/abstractions.js";
import { ForceUnlockUseCase } from "~/features/forceUnlock/abstractions.js";
import {
    RecordLockingPresenter as Abstraction,
    type IRecordLockingPresenter,
    type IRecordLockingViewModel,
    type IKickOutData,
    type RecordLockingStatus
} from "./abstractions.js";
import type { IRecordLockingLockRecord } from "~/types.js";

const HEARTBEAT_INTERVAL_MS = 20_000;

/** The errors with which the API refuses a heartbeat because the lock is no longer ours. */
const LOST_LOCK_ERRORS = [
    "RecordLocking/Entry/AlreadyLockedError",
    "RecordLocking/Identity/MismatchError"
] as const;

class RecordLockingPresenterImpl implements IRecordLockingPresenter {
    private _status: RecordLockingStatus = null;
    private _lockRecord: IRecordLockingLockRecord | null = null;
    private _entryId: string | null = null;
    private _type: string | null = null;
    private _heartbeatTimer: ReturnType<typeof setInterval> | null = null;

    constructor(
        private acquireLockUseCase: AcquireLockUseCase.Interface,
        private checkLockStatusUseCase: CheckLockStatusUseCase.Interface,
        private releaseLockUseCase: ReleaseLockUseCase.Interface,
        private forceUnlockUseCase: ForceUnlockUseCase.Interface,
        private identityContext: IdentityContext.Interface
    ) {
        makeAutoObservable<
            RecordLockingPresenterImpl,
            | "acquireLockUseCase"
            | "checkLockStatusUseCase"
            | "releaseLockUseCase"
            | "forceUnlockUseCase"
            | "identityContext"
            | "handlePageHide"
        >(this, {
            acquireLockUseCase: false,
            checkLockStatusUseCase: false,
            releaseLockUseCase: false,
            forceUnlockUseCase: false,
            identityContext: false,
            handlePageHide: false,
            vm: computed
        });
    }

    get vm(): IRecordLockingViewModel {
        return {
            status: this._status,
            lockRecord: this._lockRecord,
            lockedByUserName: this._lockRecord?.lockedBy?.displayName ?? null,
            canForceUnlock: this.checkCanForceUnlock(),
            canEdit: this._status === "acquired"
        };
    }

    private checkCanForceUnlock(): boolean {
        const identity = this.identityContext.getIdentity();

        if (identity.getPermission("recordLocking.*")) {
            return true;
        }

        const permission = identity.getPermission("recordLocking");
        return permission?.canForceUnlock === true;
    }

    async init(entryId: string, type: string): Promise<void> {
        const { id } = parseIdentifier(entryId);

        this.addPageHideListener();

        this._entryId = id;
        this._type = type;
        this._status = "checking";

        const statusResult = await this.checkLockStatusUseCase.execute({ id, type });
        if (statusResult.isFail()) {
            runInAction(() => {
                this._status = "error";
            });
            return;
        }

        const status = statusResult.value;
        if (status.locked) {
            runInAction(() => {
                this._status = "locked";
                this._lockRecord = status.lockRecord;
            });
            return;
        }

        const acquireResult = await this.acquireLockUseCase.execute({ id, type });
        if (acquireResult.isFail()) {
            runInAction(() => {
                this._status = "error";
            });
            return;
        }

        runInAction(() => {
            this._status = "acquired";
            this._lockRecord = acquireResult.value;
        });

        this.startHeartbeat(id, type);
    }

    async refreshLock(): Promise<void> {
        if (this._status !== "acquired" || !this._entryId || !this._type) {
            return;
        }

        const result = await this.acquireLockUseCase.execute({
            id: this._entryId,
            type: this._type
        });

        // On failure, the heartbeat will retry.
        if (result.isOk()) {
            runInAction(() => {
                this._lockRecord = result.value;
            });
        }
    }

    async forceUnlock(): Promise<boolean> {
        if (!this._lockRecord || !this._type) {
            return false;
        }

        const targetId = this._lockRecord.targetId;
        const type = this._type;

        const unlockResult = await this.forceUnlockUseCase.execute({ id: targetId, type });
        if (unlockResult.isFail()) {
            return false;
        }

        const acquireResult = await this.acquireLockUseCase.execute({ id: targetId, type });
        if (acquireResult.isFail()) {
            return false;
        }

        runInAction(() => {
            this._status = "acquired";
            this._lockRecord = acquireResult.value;
        });

        this.startHeartbeat(targetId, type);

        return true;
    }

    handleKickOut(data: IKickOutData): void {
        this.stopHeartbeat();

        runInAction(() => {
            this._status = "kicked-out";
            this._lockRecord = data.record;
        });
    }

    async release(): Promise<void> {
        if (this._status !== "acquired" || !this._entryId || !this._type) {
            return;
        }

        const id = this._entryId;
        const type = this._type;

        // State is cleared first so a later dispose() does not send a second unlock.
        this.stopHeartbeat();
        this.removePageHideListener();
        this.resetState();

        // `release()` rejects on failure, as its interface promises.
        const result = await this.releaseLockUseCase.execute({ id, type });
        if (result.isFail()) {
            throw result.error;
        }
    }

    dispose(): void {
        this.stopHeartbeat();
        this.removePageHideListener();

        if (this._status === "acquired" && this._entryId && this._type) {
            // Fire and forget: a failed release only leaves the lock to expire.
            void this.releaseLockUseCase.execute({ id: this._entryId, type: this._type });
        }

        this.resetState();
    }

    private resetState(): void {
        this._status = null;
        this._lockRecord = null;
        this._entryId = null;
        this._type = null;
    }

    /**
     * Only sends the unlock. Heartbeat and state stay as they are: if the browser restores the page
     * from the back/forward cache, the heartbeat re-acquires the lock by itself.
     */
    private handlePageHide = (): void => {
        if (this._status !== "acquired" || !this._entryId || !this._type) {
            return;
        }

        void this.releaseLockUseCase.execute({
            id: this._entryId,
            type: this._type,
            keepalive: true
        });
    };

    private addPageHideListener(): void {
        if (typeof window === "undefined") {
            return;
        }
        window.removeEventListener("pagehide", this.handlePageHide);
        window.addEventListener("pagehide", this.handlePageHide);
    }

    private removePageHideListener(): void {
        if (typeof window === "undefined") {
            return;
        }
        window.removeEventListener("pagehide", this.handlePageHide);
    }

    private startHeartbeat(entryId: string, type: string): void {
        this.stopHeartbeat();

        this._heartbeatTimer = setInterval(async () => {
            const result = await this.acquireLockUseCase.execute({ id: entryId, type });
            if (result.isFail()) {
                /*
                 * A request that did not get through (the API restarting, the network gone) leaves
                 * the lock ours until it expires, so the next beat tries again. The API saying
                 * that someone else holds the lock ends it, and so does the lock running out.
                 */
                const taken = LOST_LOCK_ERRORS.some(code => result.error.is(code));
                const expiresOn = this._lockRecord ? Date.parse(this._lockRecord.expiresOn) : NaN;
                const expired = Date.now() >= expiresOn;
                if (!taken && !expired) {
                    return;
                }
                this.stopHeartbeat();
                runInAction(() => {
                    this._status = "error";
                });
                return;
            }
            runInAction(() => {
                this._lockRecord = result.value;
            });
        }, HEARTBEAT_INTERVAL_MS);
    }

    private stopHeartbeat(): void {
        if (this._heartbeatTimer !== null) {
            clearInterval(this._heartbeatTimer);
            this._heartbeatTimer = null;
        }
    }
}

export const RecordLockingPresenter = Abstraction.createImplementation({
    implementation: RecordLockingPresenterImpl,
    dependencies: [
        AcquireLockUseCase,
        CheckLockStatusUseCase,
        ReleaseLockUseCase,
        ForceUnlockUseCase,
        IdentityContext
    ]
});
