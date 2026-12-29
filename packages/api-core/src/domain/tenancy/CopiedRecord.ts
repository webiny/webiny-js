import type { CatchUpConflictReason } from "./CatchUpConflict.js";
import { Expiry } from "./Expiry.js";

/* `postponed`: the round has read it and not stored it, and will read it again. */
export type CopiedRecordChange = "added" | "changed" | "deleted" | "conflict" | "postponed";

export interface CopiedRecordData {
    key: string;
    /* The fingerprint of what the old storage had when it was last read. `null` when it had none. */
    source: string | null;
    /* The fingerprint of what the move last wrote here. `null` when it wrote none, or deleted it. */
    target: string | null;
    expiresAt: string | null;
    /* The last round that found it in the old storage, or found it gone. */
    seenIn: number;
    /* The last round that found a difference, and what came of it. */
    changedIn: number | null;
    change: CopiedRecordChange | null;
    conflict: CatchUpConflictReason | null;
    /* The field of a value that the new storage refuses. */
    conflictField: string | null;
}

/*
 * - `agrees`: both storages have the same already.
 * - `apply`: only the old storage has changed it, so the new one follows.
 * - `conflict`: both have changed it, so the new storage keeps what it has.
 */
export type CopiedRecordDecision = "agrees" | "apply" | "conflict";

/*
 * What a move remembers about a record it copied. It tells a record that was changed on the old storage
 * from one that was changed on the new one, whoever changed it, without either storage keeping track.
 */
export class CopiedRecord {
    private constructor(private readonly data: CopiedRecordData) {}

    static from(data: CopiedRecordData): CopiedRecord {
        return new CopiedRecord(data);
    }

    /* A record that the move hasn't seen yet. */
    static unknown(key: string): CopiedRecord {
        return new CopiedRecord({
            key,
            source: null,
            target: null,
            expiresAt: null,
            seenIn: 0,
            changedIn: null,
            change: null,
            conflict: null,
            conflictField: null
        });
    }

    static copied(key: string, fingerprint: string, expiresAt: string | null): CopiedRecord {
        const { data } = CopiedRecord.unknown(key);
        return new CopiedRecord({ ...data, source: fingerprint, target: fingerprint, expiresAt });
    }

    get key(): string {
        return this.data.key;
    }

    /*
     * `source` is what the old storage has now, or `null` when it has none. `isGone` also covers a record
     * that is still there and isn't moved. A record that is gone because it expired wasn't deleted:
     * DynamoDB deletes expired records in its own time. One that has to be tried again counts as changed.
     */
    isUnchangedInSource(source: string | null, isGone: boolean, now: Date): boolean {
        if (this.isTriedAgain()) {
            return false;
        }
        return this.data.source === source || (isGone && this.hasExpired(now));
    }

    /* `current` is what the new storage has now, or `null` when it has none. */
    isAsWritten(current: string | null): boolean {
        return current === this.data.target;
    }

    /* `current` is as in `isAsWritten`. */
    decide(source: string | null, current: string | null, now: Date): CopiedRecordDecision {
        if (source === current) {
            return "agrees";
        }
        // Postgres deletes an expired key-value record when it's read. That isn't a change either.
        const hasExpiredHere = current === null && this.hasExpired(now);
        return this.isAsWritten(current) || hasExpiredHere ? "apply" : "conflict";
    }

    /* Both storages have the same, without this round changing anything. */
    agree(source: string | null, expiresAt: string | null, round: number): CopiedRecord {
        return this.resolve(source, expiresAt, round, null);
    }

    apply(source: string | null, expiresAt: string | null, round: number): CopiedRecord {
        const change = source === null ? "deleted" : this.data.target ? "changed" : "added";
        return this.resolve(source, expiresAt, round, change);
    }

    /* The move changed what it wrote, without a change on the old storage. */
    rewrite(target: string): CopiedRecord {
        return new CopiedRecord({ ...this.data, target });
    }

    /*
     * It can't be stored yet. A round reads what it has a note of again, as long as it hasn't seen it, so
     * only a record that the old storage didn't have before needs one.
     */
    postpone(source: string | null): CopiedRecord {
        if (this.data.source !== null) {
            return this;
        }
        return new CopiedRecord({ ...this.data, source, changedIn: null, change: "postponed" });
    }

    /*
     * The new storage keeps what it has. Only another change on the old one brings it up again, except
     * for what `isTriedAgain` tells.
     */
    refuse(
        source: string | null,
        round: number,
        conflict: CatchUpConflictReason,
        conflictField: string | null = null
    ): CopiedRecord {
        const outcome = { seenIn: round, changedIn: round, change: "conflict" as const };
        return new CopiedRecord({ ...this.data, ...outcome, source, conflict, conflictField });
    }

    /* Why `decide` found a conflict. */
    explainConflict(source: string | null, current: string | null): CatchUpConflictReason {
        if (source === null) {
            return "deletedInSource";
        }
        return current === null ? "deletedInTarget" : "changedInBoth";
    }

    /*
     * For a record that isn't on the new storage: why nothing that needs it can be stored there. `null`
     * when that's no reason, because the old storage doesn't have it either.
     */
    explainAbsence(): "needsDeleted" | "needsRefused" | null {
        const { source, target } = this.data;
        if (source === null) {
            return null;
        }
        return target === null ? "needsRefused" : "needsDeleted";
    }

    toData(): CopiedRecordData {
        return this.data;
    }

    /*
     * Also a conflict that nobody on the new storage has caused: a new folder that was read while it was
     * being moved, and what is in it. The next round brings them. The entries of a refused model come once
     * the model does.
     */
    private isTriedAgain(): boolean {
        const { change, conflict, target } = this.data;
        return (
            change === "postponed" ||
            conflict === "needsRefused" ||
            (conflict === "insideItself" && target === null)
        );
    }

    private hasExpired(now: Date): boolean {
        return Expiry.from(this.data.expiresAt).hasPassed(now);
    }

    private resolve(
        fingerprint: string | null,
        expiresAt: string | null,
        round: number,
        change: CopiedRecordChange | null
    ): CopiedRecord {
        return new CopiedRecord({
            key: this.data.key,
            source: fingerprint,
            target: fingerprint,
            expiresAt,
            seenIn: round,
            changedIn: round,
            change,
            conflict: null,
            conflictField: null
        });
    }
}
