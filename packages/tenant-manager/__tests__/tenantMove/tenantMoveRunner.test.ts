import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ModelPersistenceError } from "@webiny/api-headless-cms/domain/contentModel/errors.js";
import { TenantCopyTargetInUseError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantMoveFailedError } from "~/api/domain/errors.js";
import { MoveHarness } from "./MoveHarness.js";

const COPIED = ["users 1", "users 2", "logins 1", "copy 1", "copy 2", "verify", "access"];
const SWITCHED = ["check target", "begin rounds", "change record", "change entry"];
const STEPS = ["check", "copy", "verify", "access", "switch", "catchUp"];

describe("Tenant manager: running a move", () => {
    let harness: MoveHarness;
    let moveId: string;

    const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * 60_000);
    const stepNames = async () => (await harness.describe()).steps.map(step => step.name);
    /* What was done since the last time. */
    const takeDone = () => harness.done.splice(0);

    /* Every try until the task gives up, with the time it waits in between. */
    const failUntilItGivesUp = async () => {
        for (let runs = 0; runs < 10; runs++) {
            const ran = await harness.run();
            if (ran.isFail()) {
                return ran.error;
            }
            if (ran.value.status === "waiting") {
                later(ran.value.seconds / 60);
            }
        }
        throw new Error("The task doesn't give up.");
    };

    beforeEach(async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        harness = new MoveHarness();
        moveId = (await harness.start()).value.id;
        takeDone();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("copies, switches by itself, and catches up until nothing is missing", async () => {
        harness.rounds = ["waiting", "waiting"];

        const outcomes = await harness.runToEnd();

        expect(outcomes).toEqual([
            { status: "paused" },
            { status: "waiting", seconds: 30 },
            { status: "waiting", seconds: 30 },
            { status: "ended" }
        ]);
        expect(takeDone()).toEqual([...COPIED, ...SWITCHED, "round", "round", "round"]);
        expect(harness.recorded).toBe("pg");
        expect(harness.entry).toEqual({ storage: "pg", color: "red" });
        const move = await harness.describe();
        expect(move).toMatchObject({
            id: moveId,
            status: "finished",
            error: null,
            copied: [{ kind: "articles", done: 4, total: 4 }],
            report: {
                unrecognised: { count: 1, examples: ["ORDER#1"] },
                missingModels: ["gone"]
            },
            roundCount: 3
        });
        expect(move.steps.map(step => step.name)).toEqual(STEPS);
        expect(move.steps.every(step => step.finishedOn !== null)).toBe(true);
        expect(move.switchedOn).not.toBeNull();
        expect(move.finishedOn).not.toBeNull();
        // Its task can be started once more after it ended.
        expect((await harness.run()).value).toEqual({ status: "ended" });
        expect(takeDone()).toEqual([]);
    });

    it("does each part once when it pauses as often as it can", async () => {
        harness.rounds = ["paused"];

        const outcomes = await harness.runToEnd(() => true);

        expect(takeDone()).toEqual([...COPIED, ...SWITCHED, "round", "round"]);
        expect(outcomes.length).toBeGreaterThan(6);
    });

    const PARTS = ["users 2", "copy 2", "verify", "access"];

    it.each(PARTS)("goes on where it was when this fails for a moment: %s", async part => {
        harness.broken.add(part);
        for (let tries = 0; tries < 3; tries++) {
            expect((await harness.run()).value).toEqual({ status: "waiting", seconds: 60 });
            expect(await harness.describe()).toMatchObject({ status: "running", error: null });
        }
        harness.broken.clear();

        await harness.runToEnd();

        // Nothing that was done before is done again.
        expect(takeDone()).toEqual([...COPIED, ...SWITCHED, "round"]);
        expect(await harness.describe()).toMatchObject({ id: moveId, status: "finished" });
    });

    it.each(PARTS)("leaves the tenant where it is when this keeps failing: %s", async part => {
        harness.broken.add(part);

        const error = await failUntilItGivesUp();

        expect(error).toBeInstanceOf(TenantMoveFailedError);
        expect(error.message).toBe(`${part} failed.`);
        // With the code of what failed.
        expect(await harness.describe()).toMatchObject({
            status: "failed",
            switchedOn: null,
            error: { code: "Test/Broken", message: `${part} failed.` }
        });
        expect([harness.recorded, harness.entry.storage]).toEqual(["default", "default"]);
        harness.broken.clear();
        takeDone();
        expect((await harness.run()).value).toEqual({ status: "ended" });
        expect(takeDone()).toEqual([]);
    });

    it("doesn't give up on a long copy that gets further between its failures", async () => {
        const failures = [...Array(3).fill("copy 1"), ...Array(3).fill("copy 2"), "verify"];
        for (const part of failures) {
            harness.broken = new Set([part]);
            expect((await harness.run()).value).toEqual({ status: "waiting", seconds: 60 });
        }
        harness.broken.clear();

        await harness.runToEnd();

        expect((await harness.describe()).status).toBe("finished");
    });

    it("goes on when its state can't be saved for a moment", async () => {
        harness.before["verify"] = async () => {
            harness.before = {};
            harness.memory.next.failures = 1;
        };

        expect((await harness.run()).value).toEqual({ status: "waiting", seconds: 60 });
        await harness.runToEnd();

        expect((await harness.describe()).status).toBe("finished");
    });

    it("waits for as long as its state can't be read or saved", async () => {
        harness.before["verify"] = async () => {
            harness.before = {};
            harness.memory.next.failures = Infinity;
        };
        // More often than it tries again for anything else.
        for (let tries = 0; tries < 6; tries++) {
            expect((await harness.run()).value).toEqual({ status: "waiting", seconds: 60 });
            later(1);
        }
        harness.memory.next.failures = 0;

        await harness.runToEnd();

        // Only the part whose end wasn't saved is done again.
        const copied = COPIED.flatMap(part => (part === "verify" ? [part, part] : [part]));
        expect(takeDone()).toEqual([...copied, ...SWITCHED, "round"]);
        expect(await harness.describe()).toMatchObject({ id: moveId, status: "finished" });
    });

    it("says why it failed once that can be saved again", async () => {
        harness.before["verify"] = async () => {
            harness.before = {};
            harness.refusal = new TenantCopyTargetInUseError("pg", "acme");
            harness.memory.next.failures = 1;
        };
        expect((await harness.run()).value).toEqual({ status: "waiting", seconds: 60 });
        expect((await harness.describe()).status).toBe("running");

        expect((await harness.run()).error.message).toBe(harness.refusal!.message);

        expect(await harness.describe()).toMatchObject({
            status: "failed",
            error: { code: harness.refusal!.code }
        });
    });

    it("doesn't try again when the copy can't be used", async () => {
        harness.before["verify"] = async () => {
            harness.refusal = new TenantCopyTargetInUseError("pg", "acme");
        };

        expect((await harness.run()).error.message).toBe(harness.refusal!.message);

        expect((await harness.describe()).status).toBe("failed");
    });

    it("doesn't switch when it can't tell which models are missing", async () => {
        const modelError = new ModelPersistenceError(new Error("The models can't be read."));
        harness.modelError = modelError;

        expect((await failUntilItGivesUp()).message).toBe("The models can't be read.");

        expect((await harness.describe()).error!.code).toBe(modelError.code);
        expect(harness.recorded).toBe("default");
    });

    it.each(COPIED)("changes nothing more once it's canceled: %s", async part => {
        harness.before[part] = () => harness.cancel(moveId);

        await harness.runToEnd();

        // That part was already on its way. The check of the target changes nothing.
        expect(takeDone().filter(part => part !== "check target")).toEqual(
            COPIED.slice(0, COPIED.indexOf(part) + 1)
        );
        expect(await harness.describe()).toMatchObject({ status: "canceled", switchedOn: null });
        expect(harness.recorded).toBe("default");
    });

    it("isn't switched when it's canceled at the last moment", async () => {
        harness.before["check target"] = async () => {
            expect((await harness.cancel(moveId)).isOk()).toBe(true);
        };

        await harness.runToEnd();

        expect((await harness.describe()).status).toBe("canceled");
        expect(harness.recorded).toBe("default");
        expect(takeDone()).not.toContain("begin rounds");
    });

    it("can't be canceled from the switch on", async () => {
        const codes: string[] = [];
        for (const part of ["begin rounds", "change entry", "round"]) {
            harness.before[part] = async () => {
                codes.push((await harness.cancel(moveId)).error.code);
            };
        }

        await harness.runToEnd();

        expect(codes).toEqual(Array(3).fill("TenantManager/TenantMove/NotCancelable"));
        expect((await harness.describe()).status).toBe("finished");
    });

    it("doesn't switch to a storage that was retired during the copy", async () => {
        harness.broken.add("check target");

        expect((await harness.run()).error.message).toContain("is retired");

        expect((await harness.describe()).error!.code).toBe("TenantManager/Storage/NotMoveTarget");
        expect((await harness.latest()).hasToBeCompleted()).toBe(false);
    });

    it("keeps the copy when the new storage can't be reached right at the switch", async () => {
        harness.isTargetReachable = false;
        for (let tries = 0; tries < 3; tries++) {
            expect((await harness.run()).value).toEqual({ status: "waiting", seconds: 60 });
            expect((await harness.latest()).turn.canBeCanceled()).toBe(true);
            later(1);
        }
        harness.isTargetReachable = true;
        expect(takeDone().slice(0, COPIED.length)).toEqual(COPIED);

        await harness.runToEnd();

        expect(takeDone().filter(part => part !== "access")).toEqual([...SWITCHED, "round"]);
        expect(await harness.describe()).toMatchObject({ id: moveId, status: "finished" });
    });

    it("doesn't switch to a storage that stays out of reach", async () => {
        harness.isTargetReachable = false;

        expect((await failUntilItGivesUp()).message).toContain("it is down.");

        expect(await harness.describe()).toMatchObject({
            status: "failed",
            switchedOn: null,
            error: { code: "TenantManager/Storage/NotMoveTarget" }
        });
        expect((await harness.latest()).hasToBeCompleted()).toBe(false);
        expect(harness.recorded).toBe("default");
    });

    it("doesn't switch a tenant that runs somewhere else by now", async () => {
        harness.before["access"] = async () => {
            harness.recorded = "other-pg";
        };

        expect((await harness.run()).error.message).toContain("no longer runs on the storage");
        expect(harness.recorded).toBe("other-pg");
    });

    it.each(["begin rounds", "change record"])(
        "compares who has access once more when the switch didn't happen: %s",
        async part => {
            harness.broken.add(part);
            expect((await harness.run()).value).toEqual({ status: "waiting", seconds: 60 });
            expect(harness.recorded).toBe("default");
            expect((await harness.describe()).status).toBe("running");
            harness.broken.clear();
            takeDone();

            expect((await harness.run()).value).toEqual({ status: "paused" });
            // Until it's tried again, it can be canceled.
            expect((await harness.latest()).turn.canBeCanceled()).toBe(true);
            expect((await harness.latest()).place.checkpoint).toMatchObject({
                place: { at: null, round: null, savedOn: null }
            });
            await harness.runToEnd();

            expect(takeDone().slice(0, 5)).toEqual(["access", ...SWITCHED]);
            expect(await stepNames()).toEqual(STEPS);
            expect(harness.recorded).toBe("pg");
        }
    );

    it.each(["begin rounds", "change record"])(
        "leaves the tenant free to be moved elsewhere when it can't be switched: %s",
        async part => {
            harness.broken.add(part);

            expect((await failUntilItGivesUp()).message).toContain("could not be switched");

            expect(await harness.describe()).toMatchObject({
                status: "failed",
                switchedOn: null,
                error: { code: "TenantManager/Tenant/NotSwitched" }
            });
            expect((await harness.latest()).hasToBeCompleted()).toBe(false);
            harness.broken.clear();
            const again = await harness.start("other-pg");
            expect(again.value.id).not.toBe(moveId);
            await harness.runToEnd();
            expect(harness.recorded).toBe("other-pg");
        }
    );

    it("has to be completed when it can't be told whether the tenant was switched", async () => {
        harness.broken = new Set(["answer", "look up tenant"]);

        expect((await failUntilItGivesUp()).message).toBe("look up tenant failed.");

        expect((await harness.latest()).hasToBeCompleted()).toBe(true);
        expect((await harness.start("other-pg")).error.code).toBe(
            "TenantManager/TenantMove/NotFinished"
        );
        harness.broken.clear();
        later(1);
        expect((await harness.retry(moveId)).value.id).toBe(moveId);
        await harness.runToEnd();
        expect([harness.recorded, harness.entry.storage]).toEqual(["pg", "pg"]);
    });

    it("completes a switch whose answer got lost", async () => {
        harness.broken.add("answer");

        expect((await harness.run()).value).toEqual({ status: "paused" });

        expect((await harness.latest()).isSwitched).toBe(true);
        expect(harness.entry.storage).toBe("pg");
    });

    it("completes a switch that stopped before the tenant's entry was changed", async () => {
        harness.broken.add("change entry");
        expect((await harness.run()).value).toEqual({ status: "waiting", seconds: 60 });
        expect([harness.recorded, harness.entry.storage]).toEqual(["pg", "default"]);
        // The storage it's on now can no longer be moved to, but it's there already.
        harness.broken = new Set(["check target"]);
        takeDone();

        await harness.runToEnd();

        expect(takeDone()).toEqual(["change entry", "round"]);
        expect(harness.entry.storage).toBe("pg");
        expect((await harness.describe()).status).toBe("finished");
    });

    it("keeps an edit of the tenant's entry that was saved during the switch", async () => {
        harness.before["answer"] = async () => {
            harness.entry = { ...harness.entry, color: "blue" };
        };

        await harness.runToEnd();

        expect(harness.entry).toEqual({ storage: "pg", color: "blue" });
    });

    it("gives up catching up only after it failed four times in a row", async () => {
        harness.rounds = ["waiting"];
        await harness.run();
        harness.broken.add("round");
        for (let tries = 0; tries < 2; tries++) {
            expect((await harness.run()).value).toEqual({ status: "waiting", seconds: 60 });
        }
        harness.broken.clear();
        expect((await harness.run()).value).toEqual({ status: "waiting", seconds: 30 });

        harness.broken.add("round");
        for (let tries = 0; tries < 3; tries++) {
            expect((await harness.run()).value).toEqual({ status: "waiting", seconds: 60 });
            expect(await harness.describe()).toMatchObject({ status: "running", error: null });
        }
        expect((await harness.run()).error.message).toBe("round failed.");

        const failed = await harness.describe();
        expect(failed).toMatchObject({ status: "failed", error: { code: "Test/Broken" } });
        expect(failed.switchedOn).not.toBeNull();
        expect(harness.recorded).toBe("pg");
    });

    it("doesn't give up on a long round that gets further between its failures", async () => {
        harness.rounds = Array(8).fill("failed");

        const outcomes = await harness.runToEnd();

        expect(outcomes.filter(outcome => outcome.status === "waiting")).toHaveLength(8);
        expect((await harness.describe()).status).toBe("finished");
    });

    it("saves nothing more once another try has taken over", async () => {
        harness.rounds = ["waiting"];
        await harness.run();
        const { run } = harness.tasks.at(-1)!;
        // Frozen in the middle of a round, until the next try has done all of it.
        harness.before["round"] = async () => {
            harness.before = {};
            later(21);
            await harness.retry(moveId);
            await harness.runToEnd();
            harness.rounds = ["paused"];
        };

        expect((await harness.run(run)).value).toEqual({ status: "ended" });

        expect((await harness.describe()).status).toBe("finished");
    });

    it("shows that it's there while it has nothing to save for a long time", async () => {
        harness.rounds = Array(5).fill("paused");
        await harness.run();
        for (let run = 0; run < 5; run++) {
            await harness.run();
            later(15);
            expect((await harness.describe()).status).toBe("running");
        }
    });
});
