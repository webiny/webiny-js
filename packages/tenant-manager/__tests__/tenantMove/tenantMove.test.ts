import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { TenantMovePartFailedError } from "~/api/domain/errors.js";
import { TenantMove } from "~/api/domain/TenantMove.js";
import { TenantMovePlace } from "~/api/domain/TenantMovePlace.js";
import { createCheckpoint } from "./createMove.js";
import { createMove } from "./createMove.js";

const MINUTE = 60_000;
const noConflicts = { count: 0, first: [] };

const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * MINUTE);
const now = () => new Date();
const isoNow = () => now().toISOString();
const namesOf = (move: TenantMove) => move.describe(now()).steps.map(step => step.name);

/* As it's read again after it was saved. */
const reload = (move: TenantMove, savedOn = now()) => {
    const stored = JSON.parse(JSON.stringify(move.toStored(savedOn)));
    return TenantMove.fromStored(stored, move.turn);
};

describe("Tenant manager: a move", () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("notes when each step started and ended, and how much is copied", () => {
        const startedOn = isoNow();
        let move = createMove();
        later(1);
        const copyingOn = isoNow();
        move = move.moveTo(TenantMovePlace.copying(createCheckpoint("copy", 1)), now());
        later(1);
        // The same step again changes no times.
        move = move.moveTo(TenantMovePlace.copying(createCheckpoint("copy", 2)), now());
        expect(move.describe(now())).toMatchObject({
            status: "running",
            startedOn,
            requestedOn: startedOn,
            finishedOn: null,
            steps: [
                { name: "check", startedOn, finishedOn: copyingOn },
                { name: "copy", startedOn: copyingOn, finishedOn: null }
            ],
            copied: [{ kind: "articles", label: "Articles", done: 2, total: 4 }]
        });
    });

    it("opens a step again that it goes back to, without the ones after it", () => {
        const access = createCheckpoint("access", 4, { at: null, round: 1, savedOn: isoNow() });
        const compared = createMove().moveTo(TenantMovePlace.copying(access), now());
        const comparedOn = isoNow();
        later(1);
        const switching = compared.enterStep("switch", now());
        expect(namesOf(switching)).toEqual(["check", "access", "switch"]);

        const back = switching.returnToAccess(now());

        expect(back.describe(now()).steps.at(-1)).toEqual({
            name: "access",
            startedOn: comparedOn,
            finishedOn: null
        });
        expect(back.place.checkpoint).toMatchObject({ place: { round: null, savedOn: null } });
    });

    it("has stopped 20 minutes after it was last saved, and goes on when it's saved again", () => {
        const move = createMove();
        later(19);
        const saved = reload(move);
        later(19);
        expect(saved.isRunning(now())).toBe(true);
        expect(saved.needsSignOfLife(now())).toBe(true);

        later(2);
        expect(saved.isFailed(now())).toBe(true);
        expect(saved.describe(now())).toMatchObject({
            status: "failed",
            error: {
                code: "TenantManager/TenantMove/Stopped",
                message: "The move stopped before the tenant was switched. Try again to start over."
            }
        });
        expect(reload(saved).describe(now())).toMatchObject({ status: "running", error: null });

        const switched = reload(saved.markSwitched(now()));
        later(21);
        expect(switched.describe(now()).error!.message).toContain("Try again to go on.");
    });

    it("isn't shown as ended when only its turn says so", () => {
        const move = createMove();
        // DynamoDB can answer with what the record had before.
        const failed = move.withTurn(move.turn.to("failed"));
        expect(failed.describe(now())).toMatchObject({ status: "running", error: null });

        const saved = failed.fail(new Error("It differs."), now());
        expect(saved.describe(now())).toMatchObject({
            status: "failed",
            finishedOn: isoNow(),
            error: { code: "TenantManager/TenantMove/Failed", message: "It differs." }
        });
    });

    it("ends at the moment it was canceled", () => {
        const move = createMove();
        later(1);
        const canceledOn = isoNow();
        const canceled = move.withTurn(move.turn.cancel(now()));
        later(1);

        expect(canceled.describe(now())).toMatchObject({
            status: "canceled",
            requestedOn: canceledOn,
            finishedOn: canceledOn,
            error: null
        });
        expect(canceled.hasToBeCompleted()).toBe(false);
    });

    it("has to be completed once the tenant may run on the new storage", () => {
        const move = createMove();
        const error = new Error("It differs.");
        expect(move.hasToBeCompleted()).toBe(false);

        const atSwitch = move.enterStep("switch", now());
        const failedAtSwitch = atSwitch.withTurn(move.turn.to("failed"));
        expect(failedAtSwitch.hasToBeCompleted()).toBe(true);

        let catchingUp = move.markSwitched(now()).withTurn(move.turn.to("catchingUp"));
        for (let tries = 0; tries < 3; tries++) {
            expect(catchingUp.canTryAgainByItself(error)).toBe(true);
            catchingUp = catchingUp.noteFailedTry();
        }
        expect(catchingUp.canTryAgainByItself(error)).toBe(false);
        expect(catchingUp.forgetFailure().canTryAgainByItself(error)).toBe(true);
        const finished = catchingUp.withTurn(move.turn.to("finished"));
        expect(finished.hasToBeCompleted()).toBe(false);
    });

    it("tries again by itself before the switch when that can help, 3 times at the same place", () => {
        const passing = TenantMovePartFailedError.from(new Error("The connection was lost."));
        let move = createMove().moveTo(TenantMovePlace.copying(createCheckpoint("copy", 1)), now());
        expect(move.canTryAgainByItself(new Error("It differs."))).toBe(false);

        for (let tries = 0; tries < 3; tries++) {
            expect(move.canTryAgainByItself(passing)).toBe(true);
            move = move.noteFailedTry();
        }
        expect(move.canTryAgainByItself(passing)).toBe(false);

        const further = TenantMovePlace.copying(createCheckpoint("copy", 2));
        expect(move.moveTo(further, now()).canTryAgainByItself(passing)).toBe(true);
    });

    it("keeps what the last 50 rounds changed, and counts all of them", () => {
        let move = createMove();
        for (let round = 1; round <= 60; round++) {
            move = move.addRound({
                round,
                startedOn: isoNow(),
                finishedOn: isoNow(),
                changes: {
                    "cms/entries": { added: round, changed: 0, deleted: 0, conflicts: 0 },
                    // Nothing was carried over.
                    "core/users": { added: 0, changed: 0, deleted: 0, conflicts: 1 }
                },
                conflicts: noConflicts
            });
        }

        const { rounds, roundCount } = move.describe(now());

        expect(roundCount).toBe(60);
        expect(rounds).toHaveLength(50);
        expect(rounds.at(-1)!.changes).toEqual([
            { kind: "cms/entries", added: 60, changed: 0, deleted: 0 }
        ]);
    });
});
