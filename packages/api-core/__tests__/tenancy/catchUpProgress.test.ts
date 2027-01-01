import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CatchUpProgress } from "~/domain/tenancy/CatchUpProgress.js";
import { CatchUpWait } from "~/domain/tenancy/CatchUpWait.js";

const MINUTE = 60_000;
const SWITCHED = Date.parse("2026-12-29T12:00:00.000Z");
const at = (ms: number) => new Date(SWITCHED + ms);

const move = { copyId: "copy", source: "default", target: "pg-1" };
const begun = CatchUpProgress.begin(move);
const CHANGED = { "cms/entries": { added: 0, changed: 1, deleted: 0, conflicts: 0 } };
const ONLY_CONFLICTS = { "cms/entries": { added: 0, changed: 0, deleted: 0, conflicts: 2 } };

describe("CatchUpProgress", () => {
    it("only holds for what runs on the new storage", () => {
        expect(begun.isCatchingUpOn("pg-1")).toBe(true);
        expect(begun.isCatchingUpOn("default")).toBe(false);
    });

    it("tells what was created after the switch, but not close to it", () => {
        const first = begun.startRound(at(0), false).finishRound(at(1000), CHANGED);
        const second = first.startRound(at(MINUTE), false);
        expect(second.isCreatedAfterSwitch(at(-MINUTE))).toBe(false);
        expect(second.isCreatedAfterSwitch(at(4_999))).toBe(false);
        expect(second.isCreatedAfterSwitch(at(5_000))).toBe(true);
    });

    it("can't tell what was created after the switch before the first round", () => {
        expect(begun.isCreatedAfterSwitch(at(60 * MINUTE))).toBe(false);
    });

    it("carried over what was there before the last finished round started", () => {
        expect(begun.hasCarriedOver(at(-MINUTE))).toBe(false);
        const running = begun.startRound(at(0), false);
        expect(running.hasCarriedOver(at(-MINUTE))).toBe(false);
        expect(running.hasFinishedRound()).toBe(false);

        const finished = running.finishRound(at(2 * MINUTE), CHANGED);
        expect(finished.hasFinishedRound()).toBe(true);
        expect(finished.hasCarriedOver(at(-5_000))).toBe(true);
        // Too close: an index or a clock can be a moment behind.
        expect(finished.hasCarriedOver(at(-4_999))).toBe(false);
        // While the round was running.
        expect(finished.hasCarriedOver(at(MINUTE))).toBe(false);
    });

    it("starts the first round at once, and pauses before every other one", () => {
        expect(begun.getSecondsToNextRound(at(0))).toBe(0);
        const finished = begun.startRound(at(0), false).finishRound(at(MINUTE), CHANGED);
        expect(finished.getSecondsToNextRound(at(MINUTE))).toBe(30);
        expect(finished.getSecondsToNextRound(at(MINUTE + 29_500))).toBe(1);
        expect(finished.getSecondsToNextRound(at(MINUTE + 30_000))).toBe(0);
        expect(begun.startRound(at(0), false).abandonRound().getSecondsToNextRound(at(1))).toBe(0);
    });

    it("counts the time for old runs from the first round after the switch", () => {
        expect(begun.haveOldRunsEnded(at(60 * MINUTE))).toBe(false);
        expect(begun.oldRunsEndOn).toBeNull();
        const first = begun.startRound(at(0), false).finishRound(at(1000), CHANGED);
        const second = first.startRound(at(10 * MINUTE), false);
        expect(second.haveOldRunsEnded(at(15 * MINUTE))).toBe(false);
        expect(second.haveOldRunsEnded(at(16 * MINUTE))).toBe(true);
        expect(second.oldRunsEndOn).toEqual(at(16 * MINUTE));
    });

    it("is done after a round that found nothing, if nothing could write when it started", () => {
        const finish = (canBeLast: boolean, changes: object) => {
            return begun.startRound(at(0), canBeLast).finishRound(at(1), changes as never).isDone;
        };
        expect(finish(false, {})).toBe(false);
        expect(finish(true, CHANGED)).toBe(false);
        expect(finish(true, {})).toBe(true);
        // Some are found again by every round.
        expect(finish(true, ONLY_CONFLICTS)).toBe(true);
    });

    it("survives being stored", () => {
        const checkpoint = { round: 3, phase: "deletions" as const, place: null };
        const running = begun.startRound(at(0), true).moveTo(checkpoint);
        const stored = JSON.parse(JSON.stringify(running.toData()));
        const restored = CatchUpProgress.fromStored(stored);
        expect(restored.checkpoint).toEqual(checkpoint);
        expect(restored.toData()).toEqual(running.toData());
    });
});

describe("CatchUpWait", () => {
    it("checks less often the longer it lasts", () => {
        const wait = CatchUpWait.fromStored(CatchUpWait.start(at(0)).toData());
        const secondsAfter = (ms: number) => wait.getSecondsToNextCheck(at(ms));
        expect(secondsAfter(0)).toBe(10);
        expect(secondsAfter(2 * MINUTE)).toBe(30);
        expect(secondsAfter(24 * 60 * MINUTE)).toBe(900);
    });

    it("keeps its start when it already began", () => {
        expect(CatchUpWait.resume(undefined, at(MINUTE)).since).toEqual(at(MINUTE));
        expect(CatchUpWait.resume(at(0).toISOString(), at(MINUTE)).since).toEqual(at(0));
    });
});
