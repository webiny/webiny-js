import { randomUUID } from "node:crypto";
import { CatchUpChanges } from "@webiny/api-core/domain/tenancy/CatchUpChanges.js";
import type { TenantCatchUpRounds } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import type { TenantMoveDetails } from "~/shared/TenantMoveRecord.js";
import type { TenantMoveRecord } from "~/shared/TenantMoveRecord.js";
import type { TenantMoveReport } from "~/shared/TenantMoveRecord.js";
import type { TenantMoveStatus } from "~/shared/TenantMoveRecord.js";
import type { TenantMoveStepName } from "~/shared/TenantMoveRecord.js";
import { TenantMoveFailedError } from "./errors.js";
import { TenantMovePartFailedError } from "./errors.js";
import { TenantMovePersistenceError } from "./errors.js";
import { TenantMoveStoppedError } from "./errors.js";
import { TenantMoveTargetError } from "./errors.js";
import { TenantMovePlace } from "./TenantMovePlace.js";
import type { TenantMovePlaceDto } from "./TenantMovePlace.js";
import { TenantMoveTurn } from "./TenantMoveTurn.js";
import type { TenantMoveRun } from "./TenantMoveTurn.js";

/* Plain JSON. */
export interface StoredTenantMove extends TenantMoveDetails {
    /* When its task last showed that it's there. */
    savedOn: string;
    /* Where the task goes on before the switch. After it, `TenantCatchUpRounds` knows. */
    place: TenantMovePlaceDto | null;
    /* How often in a row the task failed at the same place, and tried again by itself. */
    failedTries: number;
    /* That place, as a fingerprint. `null` when nothing failed. */
    failedAt: string | null;
}

export type NewTenantMove = Pick<TenantMoveDetails, "tenantId" | "source" | "target">;

/*
 * A healthy task saves the move after every batch. A Lambda function runs for 15 minutes at most, so
 * after this its run must be gone.
 */
const STOPPED_AFTER_MS = 20 * 60_000;
/* Saved at least this often while the task has nothing else to save. */
const SHOWS_IT_RUNS_EVERY_MS = 60_000;
const MAX_FAILED_TRIES = 3;
/*
 * A request ends within 30 seconds, so whatever a person saved on the old storage is there by then. Only
 * background tasks can go on for longer.
 */
const REQUESTS_END_AFTER_MS = 30_000;
/* A round without changes says little, and there can be hundreds. */
const KEPT_ROUNDS = 50;

/*
 * One move of a tenant to another storage. Its turn is the truth about how far it is: this record is
 * saved only by the task that has the turn.
 */
export class TenantMove {
    private constructor(
        private readonly data: StoredTenantMove,
        public readonly turn: TenantMoveTurn
    ) {}

    static start({ tenantId, source, target }: NewTenantMove, now: Date): TenantMove {
        const id = randomUUID();
        const startedOn = now.toISOString();
        const data: StoredTenantMove = {
            id,
            tenantId,
            source,
            target,
            startedOn,
            switchedOn: null,
            finishedOn: null,
            steps: [{ name: "check", startedOn, finishedOn: null }],
            copied: [],
            report: null,
            rounds: [],
            roundCount: 0,
            conflicts: { count: 0, first: [] },
            error: null,
            savedOn: startedOn,
            place: null,
            failedTries: 0,
            failedAt: null
        };
        return new TenantMove(data, TenantMoveTurn.start(id, now));
    }

    static fromStored(data: StoredTenantMove, turn: TenantMoveTurn): TenantMove {
        return new TenantMove(data, turn);
    }

    get id(): string {
        return this.data.id;
    }

    get tenantId(): string {
        return this.data.tenantId;
    }

    get source(): string {
        return this.data.source;
    }

    get target(): string {
        return this.data.target;
    }

    get run(): TenantMoveRun {
        return { tenantId: this.tenantId, moveId: this.id, startedAt: this.turn.at };
    }

    get place(): TenantMovePlace {
        return TenantMovePlace.fromStored(this.data.place);
    }

    /* The tenant runs on the new storage. */
    get isSwitched(): boolean {
        return this.data.switchedOn !== null;
    }

    /* The one it's at, or was at when it ended. */
    get currentStep(): TenantMoveStepName | undefined {
        return this.data.steps.at(-1)?.name;
    }

    /*
     * Read a moment too early: its turn is further than what is saved. DynamoDB can answer with what a
     * record had before.
     */
    get isOutdated(): boolean {
        return this.turn.phase === "catchingUp" && !this.isSwitched;
    }

    /* Whether its task is at work, going by when it was last heard of. */
    isRunning(now: Date): boolean {
        return this.getStatus(now) === "running";
    }

    isFailed(now: Date): boolean {
        return this.getStatus(now) === "failed";
    }

    isFinished(): boolean {
        return this.turn.phase === "finished";
    }

    /* Whether at most the work within a step differs, such as how much is copied. */
    isAtSameStageAs(other: TenantMove, now: Date): boolean {
        return (
            this.getStatus(now) === other.getStatus(now) &&
            this.currentStep === other.currentStep &&
            this.data.switchedOn === other.data.switchedOn &&
            this.data.roundCount === other.data.roundCount
        );
    }

    /*
     * Whether the new storage has everything that people changed on the old one: a round read the old
     * storage after their last requests had ended.
     */
    hasChangesOfPeople(): boolean {
        const { switchedOn, rounds } = this.data;
        const lastRound = rounds.at(-1);
        if (switchedOn === null || !lastRound) {
            return false;
        }
        const requestsEndedAt = Date.parse(switchedOn) + REQUESTS_END_AFTER_MS;
        return Date.parse(lastRound.startedOn) >= requestsEndedAt;
    }

    /*
     * Whether the tenant may run on the new storage already, and can lack data there. Then only this
     * move can go on: a new one would leave behind what this one hasn't carried over.
     */
    hasToBeCompleted(): boolean {
        const { phase } = this.turn;
        if (phase === "canceled" || phase === "finished") {
            return false;
        }
        const isAtSwitch = this.currentStep === "switch";
        return this.isSwitched || isAtSwitch || phase === "switching" || phase === "catchingUp";
    }

    /*
     * Whether the task should go on by itself after this error. A database can be gone for a moment, which
     * must not cost a large tenant its whole copy. After the switch anything is worth another try, because
     * the tenant's own tasks wait for the move.
     */
    canTryAgainByItself(error: Error): boolean {
        const isWorthIt = this.hasToBeCompleted() || TenantMove.canPass(error);
        return isWorthIt && this.failedTriesHere < MAX_FAILED_TRIES;
    }

    /* Every other error says what keeps the move from going on, and would only come back. */
    private static canPass(error: Error): boolean {
        if (error instanceof TenantMoveTargetError) {
            return error.canPass;
        }
        return (
            error instanceof TenantMovePersistenceError ||
            error instanceof TenantMovePartFailedError
        );
    }

    /* A long copy can fail now and then, as long as it gets further in between. */
    private get failedTriesHere(): number {
        return this.data.failedAt === this.place.fingerprint ? this.data.failedTries : 0;
    }

    /* Whether something failed, and nothing has gone well since then. */
    hasFailedTries(): boolean {
        return this.data.failedTries > 0;
    }

    needsSignOfLife(now: Date): boolean {
        return now.getTime() - Date.parse(this.data.savedOn) >= SHOWS_IT_RUNS_EVERY_MS;
    }

    withTurn(turn: TenantMoveTurn): TenantMove {
        return new TenantMove(this.data, turn);
    }

    /*
     * Does nothing when it's already there, so that a repeated part of the work changes no times. A step
     * that it goes back to is open again, and the ones after it haven't happened.
     */
    enterStep(name: TenantMoveStepName, now: Date): TenantMove {
        const { steps } = this.data;
        const index = steps.findIndex(step => step.name === name);
        if (index !== -1) {
            const isLast = index === steps.length - 1;
            const reopened = { ...steps[index], finishedOn: null };
            return isLast ? this : this.with({ steps: [...steps.slice(0, index), reopened] });
        }
        const startedOn = now.toISOString();
        return this.with({
            steps: [...this.closeSteps(startedOn), { name, startedOn, finishedOn: null }]
        });
    }

    moveTo(place: TenantMovePlace, now: Date): TenantMove {
        const { copied } = this.data;
        return this.enterStep(place.step, now).with({
            place: place.toDto(),
            copied: place.checkpoint ? place.copied : copied
        });
    }

    /* The switch didn't happen, so who has access has to be compared again right before the next try. */
    returnToAccess(now: Date): TenantMove {
        return this.moveTo(this.place.withoutAccess(), now).enterStep("access", now);
    }

    completeCopy(report: TenantMoveReport): TenantMove {
        return this.with({ report });
    }

    /* The tenant's record names the new storage. */
    markSwitched(now: Date): TenantMove {
        return this.isSwitched
            ? this
            : this.with({
                  switchedOn: now.toISOString(),
                  place: null,
                  failedTries: 0,
                  failedAt: null
              });
    }

    addRound(report: TenantCatchUpRounds.RoundReport): TenantMove {
        const { startedOn, finishedOn, conflicts } = report;
        const changes = CatchUpChanges.from(report.changes).listChangedKinds();
        const rounds = [...this.data.rounds, { startedOn, finishedOn, changes }];
        return this.with({
            rounds: rounds.slice(-KEPT_ROUNDS),
            roundCount: this.data.roundCount + 1,
            conflicts
        });
    }

    noteFailedTry(): TenantMove {
        return this.with({
            failedTries: this.failedTriesHere + 1,
            failedAt: this.place.fingerprint
        });
    }

    /* The task got further, so what failed before no longer counts. */
    forgetFailure(): TenantMove {
        return this.with({ failedTries: 0, failedAt: null, error: null, finishedOn: null });
    }

    finish(now: Date): TenantMove {
        const finishedOn = now.toISOString();
        return this.with({ steps: this.closeSteps(finishedOn), finishedOn, error: null });
    }

    /* The step it failed in stays open. */
    fail(error: Error & { code?: string }, now: Date): TenantMove {
        const { message, code = new TenantMoveFailedError(error).code } = error;
        return this.with({ finishedOn: now.toISOString(), error: { code, message } });
    }

    toStored(now: Date): StoredTenantMove {
        return { ...this.data, savedOn: now.toISOString() };
    }

    /* As a person should see it: one whose task is gone has failed. */
    describe(now: Date): TenantMoveRecord {
        const {
            savedOn: _savedOn,
            place: _place,
            failedTries: _failedTries,
            ...details
        } = this.data;
        const status = this.getStatus(now);
        const { phase, at } = this.turn;
        const requestedOn = new Date(at).toISOString();
        const move = { ...details, status, requestedOn };
        if (status === "canceled") {
            return { ...move, finishedOn: requestedOn, error: null };
        }
        if (status === phase) {
            return move;
        }
        if (status === "failed") {
            const { code, message } = new TenantMoveStoppedError(this.isSwitched);
            return { ...move, finishedOn: null, error: { code, message } };
        }
        // An earlier failure can still be saved with it.
        return { ...move, finishedOn: null, error: null };
    }

    private getStatus(now: Date): TenantMoveStatus {
        const { phase, at } = this.turn;
        if (phase === "canceled") {
            return phase;
        }
        // The outcome is saved before the turn, so without it, this was read a moment too early.
        if (!this.turn.isRunning() && this.data.finishedOn !== null) {
            return phase === "finished" ? "finished" : "failed";
        }
        const lastHeardOf = Math.max(Date.parse(this.data.savedOn), at);
        return now.getTime() - lastHeardOf > STOPPED_AFTER_MS ? "failed" : "running";
    }

    private closeSteps(finishedOn: string) {
        return this.data.steps.map(step => ({
            ...step,
            finishedOn: step.finishedOn ?? finishedOn
        }));
    }

    private with(changes: Partial<StoredTenantMove>): TenantMove {
        return new TenantMove({ ...this.data, ...changes }, this.turn);
    }
}
