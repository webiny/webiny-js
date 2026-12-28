import { randomUUID } from "node:crypto";
import type { StorageCopyRecord } from "~/shared/StorageCopyRecord.js";
import type { StorageCopyReport } from "~/shared/StorageCopyRecord.js";
import { StorageCopyStatus } from "~/shared/StorageCopyStatus.js";
import { StorageCopyFailedError } from "./errors.js";
import { StorageCopyStoppedError } from "./errors.js";
import { StorageCopyTurn } from "./StorageCopyTurn.js";

interface StoredState {
    turn: StorageCopyTurn;
    /* When a running copy last saved its place, if it did. */
    savedOn?: string;
}

/*
 * A healthy copy saves its place after every batch. A Lambda function runs for 15 minutes at most, so
 * after this its run must be gone.
 */
const STOPPED_AFTER_MS = 20 * 60_000;
/* Far longer than the request that switches a tenant can take. */
const SWITCH_ENDED_AFTER_MS = 5 * 60_000;

/* One copy of a tenant's data to another storage, and what came of it. */
export class StorageCopy {
    private constructor(
        private readonly record: StorageCopyRecord,
        private readonly state: StoredState
    ) {}

    static start(copy: Pick<StorageCopyRecord, "tenantId" | "source" | "target">): StorageCopy {
        const { tenantId, source, target } = copy;
        const id = randomUUID();
        const record: StorageCopyRecord = {
            id,
            tenantId,
            source,
            target,
            status: "copying",
            startedOn: new Date().toISOString(),
            finishedOn: null,
            switchedOn: null,
            error: null,
            report: null
        };
        return new StorageCopy(record, { turn: StorageCopyTurn.copying(id) });
    }

    /* `state` is what root has stored about it now. Without it, the copy is taken to be running. */
    static fromRecord(record: StorageCopyRecord, state?: StoredState): StorageCopy {
        return new StorageCopy(record, state ?? { turn: StorageCopyTurn.copying(record.id) });
    }

    get id(): string {
        return this.record.id;
    }

    get tenantId(): string {
        return this.record.tenantId;
    }

    get source(): string {
        return this.record.source;
    }

    get target(): string {
        return this.record.target;
    }

    get turn(): StorageCopyTurn {
        return this.state.turn;
    }

    /* Its task can be running, or gone: that shows in when it last saved its place. */
    isUnfinished(): boolean {
        return this.status.isUnfinished();
    }

    isRunning(now: Date): boolean {
        return this.isUnfinished() && !this.hasStopped(now);
    }

    isWaitingForSwitch(): boolean {
        return this.status.isWaitingForSwitch();
    }

    isUsed(): boolean {
        return this.status.isUsed();
    }

    isBeingSwitched(now: Date): boolean {
        const earliest = now.getTime() - SWITCH_ENDED_AFTER_MS;
        return !this.isUsed() && this.turn.hasSwitchStartedSince(earliest);
    }

    complete(report: StorageCopyReport): StorageCopy {
        return this.end({ status: "copied", report });
    }

    fail(error: Error & { code?: string }): StorageCopy {
        const { message, code = new StorageCopyFailedError(error).code } = error;
        return this.end({ status: "failed", error: { code, message } });
    }

    markSwitched(): StorageCopy {
        const switchedOn = new Date().toISOString();
        const record: StorageCopyRecord = { ...this.record, status: "switched", switchedOn };
        return new StorageCopy(record, this.state);
    }

    toRecord(): StorageCopyRecord {
        return this.record;
    }

    /* As a person should see it: a copy whose task is gone has failed. */
    describe(now: Date): StorageCopyRecord {
        if (!this.isUnfinished() || !this.hasStopped(now)) {
            return this.record;
        }
        const { code, message } = new StorageCopyStoppedError();
        return { ...this.record, status: "failed", error: { code, message } };
    }

    private get status(): StorageCopyStatus {
        return StorageCopyStatus.from(this.record.status);
    }

    /*
     * Only the time counts, not the turn: a copy that finishes ends its turn a moment before its outcome
     * is saved, and must not show as failed in between.
     */
    private hasStopped(now: Date): boolean {
        const savedOn = this.state.savedOn ?? this.record.startedOn;
        return now.getTime() - Date.parse(savedOn) > STOPPED_AFTER_MS;
    }

    private end(outcome: Partial<StorageCopyRecord>): StorageCopy {
        const record = { ...this.record, ...outcome, finishedOn: new Date().toISOString() };
        return new StorageCopy(record, { turn: StorageCopyTurn.ended(this.id) });
    }
}
