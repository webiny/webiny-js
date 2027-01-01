import { CatchUpChanges } from "./CatchUpChanges.js";
import type { CatchUpChangesData } from "./CatchUpChanges.js";
import type { TenantCatchUp } from "~/features/tenancy/TenantCopy/abstractions.js";

interface RunningRound {
    startedOn: string;
    /* `null` before its first batch. */
    checkpoint: TenantCatchUp.Checkpoint | null;
    /* Nothing could write to the old storage any more when it started. */
    canBeLast: boolean;
}

interface FinishedRound {
    startedOn: string;
    finishedOn: string;
}

/* Plain JSON. */
export interface CatchUpProgressData {
    copyId: string;
    /* The ids of the storages. */
    source: string;
    target: string;
    /* When the tenant was first seen to run on the new storage, a moment after the switch. `null` until then. */
    switchedOn: string | null;
    round: RunningRound | null;
    lastRound: FinishedRound | null;
    /* The last round found nothing new, and nothing can write to the old storage. */
    isDone: boolean;
}

/*
 * How far a tenant's new storage has caught up with its old one. It's written before the switch, so
 * that everything that runs after it can tell whether what it needs has arrived.
 */
export class CatchUpProgress {
    /*
     * Work that started before the switch goes on where it started. A Lambda function runs for 15 minutes
     * at most, and one that starts right after the switch can still have read the tenant's old record.
     */
    private static readonly OLD_RUNS_END_AFTER_MS = 16 * 60_000;
    /* An index of DynamoDB can be a moment behind, and so can the clock of whoever started the round. */
    private static readonly SETTLES_AFTER_MS = 5_000;
    /* Every round reads all of the tenant's data. */
    private static readonly PAUSE_BETWEEN_ROUNDS_MS = 30_000;

    private constructor(private readonly data: CatchUpProgressData) {}

    static begin(move: Pick<CatchUpProgressData, "copyId" | "source" | "target">): CatchUpProgress {
        const { copyId, source, target } = move;
        return new CatchUpProgress({
            copyId,
            source,
            target,
            switchedOn: null,
            round: null,
            lastRound: null,
            isDone: false
        });
    }

    static fromStored(data: CatchUpProgressData): CatchUpProgress {
        return new CatchUpProgress(data);
    }

    get copyId(): string {
        return this.data.copyId;
    }

    get source(): string {
        return this.data.source;
    }

    get target(): string {
        return this.data.target;
    }

    /* Where the running round goes on. `undefined` when it has to start. */
    get checkpoint(): TenantCatchUp.Checkpoint | undefined {
        return this.data.round?.checkpoint ?? undefined;
    }

    /* `null` until one is finished. */
    get lastRound(): FinishedRound | null {
        return this.data.lastRound;
    }

    get isDone(): boolean {
        return this.data.isDone;
    }

    /* Whether something that runs on this storage can still lack data. Not before the switch. */
    isCatchingUpOn(storage: string): boolean {
        return storage === this.data.target;
    }

    /*
     * Whether something that only the new storage has was created there, going by when it was created. If
     * not, it's a copy of something that the old storage has deleted since, and a round will delete it.
     */
    isCreatedAfterSwitch(createdOn: Date): boolean {
        const { switchedOn } = this.data;
        // Not known before the first round. The time of `begin` doesn't do: the switch can take a while.
        if (switchedOn === null) {
            return false;
        }
        return createdOn.getTime() >= Date.parse(switchedOn) + CatchUpProgress.SETTLES_AFTER_MS;
    }

    hasRunningRound(): boolean {
        return this.data.round !== null;
    }

    hasFinishedRound(): boolean {
        return this.data.lastRound !== null;
    }

    /* Whether everything that was on the old storage at this time is on the new one. */
    hasCarriedOver(time: Date): boolean {
        const { lastRound } = this.data;
        if (!lastRound) {
            return false;
        }
        const settledAt = time.getTime() + CatchUpProgress.SETTLES_AFTER_MS;
        return Date.parse(lastRound.startedOn) >= settledAt;
    }

    getSecondsToNextRound(now: Date): number {
        const { lastRound } = this.data;
        if (!lastRound) {
            return 0;
        }
        const startsAt = Date.parse(lastRound.finishedOn) + CatchUpProgress.PAUSE_BETWEEN_ROUNDS_MS;
        return Math.max(0, Math.ceil((startsAt - now.getTime()) / 1000));
    }

    /*
     * When a run with a time limit that started before the switch must have ended. The last round can't
     * start any earlier. `null` before the first one.
     */
    get oldRunsEndOn(): Date | null {
        const { switchedOn } = this.data;
        return switchedOn === null
            ? null
            : new Date(Date.parse(switchedOn) + CatchUpProgress.OLD_RUNS_END_AFTER_MS);
    }

    haveOldRunsEnded(now: Date): boolean {
        const endOn = this.oldRunsEndOn;
        return endOn !== null && now >= endOn;
    }

    /* Only once the tenant runs on the new storage. */
    startRound(now: Date, canBeLast: boolean): CatchUpProgress {
        const startedOn = now.toISOString();
        const switchedOn = this.data.switchedOn ?? startedOn;
        return this.with({ switchedOn, round: { startedOn, checkpoint: null, canBeLast } });
    }

    moveTo(checkpoint: TenantCatchUp.Checkpoint): CatchUpProgress {
        const { round } = this.data;
        return round ? this.with({ round: { ...round, checkpoint } }) : this;
    }

    finishRound(now: Date, changes: CatchUpChangesData): CatchUpProgress {
        const { round } = this.data;
        if (!round) {
            return this;
        }
        return this.with({
            round: null,
            lastRound: { startedOn: round.startedOn, finishedOn: now.toISOString() },
            isDone: round.canBeLast && CatchUpChanges.from(changes).isEmpty()
        });
    }

    /* The next one starts at once. */
    abandonRound(): CatchUpProgress {
        return this.with({ round: null });
    }

    toData(): CatchUpProgressData {
        return this.data;
    }

    private with(changes: Partial<CatchUpProgressData>): CatchUpProgress {
        return new CatchUpProgress({ ...this.data, ...changes });
    }
}
