import { randomUUID } from "node:crypto";
import type { UnrecognisedRecordsData } from "@webiny/api-core/domain/tenancy/UnrecognisedRecords.js";
import { StorageCopyFailedError } from "./errors.js";
import { StorageCopyStoppedError } from "./errors.js";
import { StorageCopyTurn } from "./StorageCopyTurn.js";

export type StorageCopyStatus = "copying" | "copied" | "failed" | "switched";

/* What root should know about a finished copy. Neither keeps it from being used. */
export interface StorageCopyReport {
    /* Records on the old storage that aren't in the copy, because no part of Webiny knows them. */
    unrecognised: UnrecognisedRecordsData;
    /* The ids of models that no longer exist, but have entries. The entries were copied. */
    missingModels: string[];
}

export interface StorageCopyFailure {
    code: string;
    message: string;
}

/* Plain JSON. */
export interface StorageCopyRecord {
    id: string;
    tenantId: string;
    /* The ids of the storages. */
    source: string;
    target: string;
    status: StorageCopyStatus;
    startedOn: string;
    finishedOn: string | null;
    switchedOn: string | null;
    error: StorageCopyFailure | null;
    report: StorageCopyReport | null;
}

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

    /* No outcome is saved yet. Its task can be running, or gone: that shows in when it last saved its place. */
    isUnfinished(): boolean {
        return this.record.status === "copying";
    }

    isRunning(now: Date): boolean {
        return this.isUnfinished() && !this.hasStopped(now);
    }

    /* Verified, and not used yet. A switch that failed halfway leaves it so, and can be repeated. */
    isUsable(): boolean {
        return this.record.status === "copied";
    }

    isUsed(): boolean {
        return this.record.status === "switched";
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
