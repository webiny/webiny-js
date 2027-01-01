/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError } from "./setupTenantMoves.js";
import { failure } from "./setupTenantMoves.js";
import { LATER } from "./setupTenantMoves.js";
import { moveOf } from "./setupTenantMoves.js";
import { ROUND_MS } from "./setupTenantMoves.js";
import { setup } from "./setupTenantMoves.js";
import { STARTED } from "./setupTenantMoves.js";
import { stepOf } from "./setupTenantMoves.js";
import { storages } from "./setupTenantMoves.js";
import { tenantEntry } from "./setupTenantMoves.js";
import { TENANT_MOVE_CHANGED_ACTION } from "~/shared/liveUpdateActions.js";
import { TENANT_MOVE_STARTED_ACTION } from "~/shared/liveUpdateActions.js";

/* So many seconds after the start. */
const at = (seconds: number) => new Date(Date.parse(STARTED) + seconds * 1000).toISOString();

const COPIED = [
    { kind: "core/users", label: "users", done: 3, total: 3 },
    { kind: "cms/entries", label: "entries", done: 1200, total: 1200 }
];
const BEFORE_SWITCH = [
    stepOf("check", STARTED, at(1)),
    stepOf("copy", at(1), at(66)),
    stepOf("verify", at(66), at(66)),
    stepOf("access", at(66), at(67))
];
const SWITCHED = {
    switchedOn: at(68),
    steps: [...BEFORE_SWITCH, stepOf("switch", at(67), at(68)), stepOf("catchUp", at(68))],
    copied: COPIED
};
const roundAt = (
    seconds: number,
    changes: { kind: string; added?: number; deleted?: number }[]
) => ({
    startedOn: at(seconds),
    finishedOn: at(seconds + 1),
    changes: changes.map(change => ({ added: 0, changed: 0, deleted: 0, ...change }))
});

async function openPanel(...args: Parameters<typeof setup>) {
    const admin = await setup(...args);
    const openFor = async (id: string) => {
        admin.panel.open(admin.tenant(id));
        await vi.advanceTimersByTimeAsync(0);
    };
    return {
        ...admin,
        openFor,
        move: () => admin.panel.vm.move!,
        steps: () => admin.panel.vm.move!.steps.map(({ name, status }) => `${name}: ${status}`),
        timesRead: () => admin.api.getTenantMove.mock.calls.length
    };
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(at(70));
});

afterEach(() => {
    vi.useRealTimers();
});

describe("Tenant Manager — the panel of a tenant's move", () => {
    it("follows a move through its steps, and stops asking once it's finished", async () => {
        const { api, panel, openFor, nextRound, move, steps, timesRead } = await openPanel([
            tenantEntry("acme")
        ]);
        api.moves = [
            moveOf("acme", {
                steps: [stepOf("check", STARTED, at(1)), stepOf("copy", at(1))],
                copied: [
                    { kind: "core/users", label: "users", done: 0, total: null },
                    { kind: "cms/entries", label: "entries", done: 300, total: 1200 }
                ]
            })
        ];

        panel.open({ entryId: "acme", values: { name: "Acme" } } as never);
        expect(panel.vm).toMatchObject({ open: true, isLoading: true, move: null });
        await openFor("acme");

        expect(panel.vm).toMatchObject({
            title: 'Move of "ACME"',
            isLoading: false,
            error: null,
            canCancel: true,
            canTryAgain: false
        });
        expect(move()).toMatchObject({
            route: "Default (Main) → Europe",
            runsOn: "Default (Main)",
            period: "Started 2026-12-28 10:00",
            outcome: { type: "info", title: "The tenant is being moved" },
            copy: {
                percent: 25,
                amount: "300 records",
                kinds: [
                    { label: "users", amount: "0" },
                    { label: "entries", amount: `300 of ${(1200).toLocaleString()}` }
                ]
            },
            catchUp: null,
            notices: []
        });
        expect(steps()).toEqual([
            "check: done",
            "copy: running",
            "verify: waiting",
            "access: waiting",
            "switch: waiting",
            "catchUp: waiting"
        ]);
        expect(
            move()
                .steps.map(step => step.time)
                .slice(0, 3)
        ).toEqual(["10:00:00, took 1 s", "since 10:00:01", null]);

        api.moves = [moveOf("acme", SWITCHED)];
        await nextRound();
        expect(move()).toMatchObject({
            runsOn: "Europe",
            outcome: { title: "The tenant was switched and is catching up" },
            catchUp: { arrival: { type: "warning" }, rounds: [] },
            copy: { percent: 100 }
        });
        expect(move().steps[1].time).toBe("10:00:01, took 1 min 5 s");
        expect(move().steps[2].time).toBe("10:01:06, took less than 1 s");
        expect(panel.vm.canCancel).toBe(false);

        api.moves = [
            moveOf("acme", {
                ...SWITCHED,
                status: "finished",
                finishedOn: at(1030),
                steps: SWITCHED.steps.map(step => ({ ...step, finishedOn: at(1030) }))
            })
        ];
        await nextRound();
        expect(move()).toMatchObject({
            period: "Started 2026-12-28 10:00, ended 2026-12-28 10:17",
            outcome: { type: "success", title: "The move is finished" },
            catchUp: { duration: null }
        });
        const read = timesRead();
        await nextRound(5);
        expect(timesRead()).toBe(read);
    });

    it("follows a move as soon as the API says that it changed, also one started anew", async () => {
        const { api, live, panel, openFor, nextRound, timesRead } = await openPanel([
            tenantEntry("acme")
        ]);
        live.setConnected(true);
        api.moves = [moveOf("acme")];
        await openFor("acme");
        const hear = async (action: string) => {
            live.receive(action);
            await vi.advanceTimersByTimeAsync(0);
        };

        await nextRound(9);
        expect(timesRead()).toBe(1);
        api.moves = [moveOf("acme", { status: "finished", finishedOn: at(69) })];
        await hear(TENANT_MOVE_CHANGED_ACTION);
        expect(panel.vm.canCancel).toBe(false);
        expect(timesRead()).toBe(2);

        // It's over, so a message about another tenant's move doesn't matter.
        await hear(TENANT_MOVE_CHANGED_ACTION);
        await nextRound(20);
        expect(timesRead()).toBe(2);

        api.moves = [moveOf("acme", { id: "another", startedOn: LATER, requestedOn: LATER })];
        await hear(TENANT_MOVE_STARTED_ACTION);
        expect(panel.vm.canCancel).toBe(true);
    });

    it("shows what each round carried over, and what is still to come", async () => {
        const { api, openFor, nextRound, move } = await openPanel([tenantEntry("acme")]);
        api.catchingUp = { waitingTasks: 0, catchesUpUntil: null };
        api.moves = [moveOf("acme", SWITCHED)];
        await openFor("acme");
        expect(move().catchUp?.duration).toMatch(/^It goes on catching up for a while, /);

        api.catchingUp = { waitingTasks: 2, catchesUpUntil: at(1028) };
        api.moves = [
            moveOf("acme", {
                ...SWITCHED,
                roundCount: 52,
                rounds: [
                    roundAt(70, [
                        { kind: "core/users", deleted: 1 },
                        { kind: "cms/entries", added: 2, deleted: 1 },
                        // Registered by a part that the copy didn't have yet.
                        { kind: "new/kind", added: 1 }
                    ]),
                    roundAt(101, [])
                ]
            })
        ];
        await nextRound();

        expect(move().catchUp).toEqual({
            arrival: { type: "success", text: "Changes made during the copy have arrived." },
            duration:
                "It goes on catching up until 10:17:08 at least, because work that started before the switch can still write to Default (Main).",
            waitingTasks:
                "2 background tasks of the tenant wait until the changes from Default (Main) have arrived.",
            rounds: [
                { number: 52, time: "10:01:41", changes: "No changes" },
                {
                    number: 51,
                    time: "10:01:10",
                    changes: "users: 1 deleted; entries: 2 added, 1 deleted; new/kind: 1 added"
                }
            ],
            roundsNote: "The last 2 of 52 rounds."
        });

        vi.setSystemTime(at(1100));
        await nextRound();
        expect(move().catchUp?.duration).toMatch(/^It ends after the next round/);
    });

    it("adds the date to what happened on another day than the start", async () => {
        const { api, openFor, move } = await openPanel([tenantEntry("acme")]);
        const twoDays = 2 * 24 * 60 * 60;
        api.moves = [
            moveOf("acme", {
                ...SWITCHED,
                roundCount: 2,
                rounds: [roundAt(70, []), roundAt(twoDays, [])]
            })
        ];
        await openFor("acme");

        expect(move().catchUp?.rounds.map(round => round.time)).toEqual([
            "2026-12-30 10:00:00",
            "10:01:10"
        ]);
    });

    it("lists conflicts, records that weren't copied, and deleted models", async () => {
        const { api, openFor, move } = await openPanel([tenantEntry("acme")]);
        const conflict = {
            kind: "cms/entries",
            key: "article/1",
            reason: "changedInBoth" as const,
            field: null,
            message: 'one of the entries was changed on both storages: "article/1"'
        };
        api.moves = [
            moveOf("acme", {
                ...SWITCHED,
                roundCount: 1,
                conflicts: { count: 3, first: [conflict] },
                report: {
                    unrecognised: { count: 1, examples: ["T#acme#CUSTOM"] },
                    missingModels: ["gone"]
                }
            })
        ];
        await openFor("acme");

        expect(move().notices).toMatchObject([
            {
                id: "conflicts",
                title: "Conflicts (3)",
                items: [conflict.message],
                more: "And 2 more."
            },
            {
                id: "unrecognised",
                title: "Records that weren't copied (1)",
                items: ["T#acme#CUSTOM"],
                more: null
            },
            { id: "missingModels", items: ["gone"], more: null }
        ]);
        expect(move().catchUp?.arrival.text).toContain("except for the ones listed");
    });

    it("cancels the move, says so, and doesn't let an older answer undo it", async () => {
        const { api, panel, openFor, nextRound, move, steps } = await openPanel([
            tenantEntry("acme")
        ]);
        const steps0 = [stepOf("check", STARTED, at(1)), stepOf("copy", at(1))];
        const running = moveOf("acme", { steps: steps0 });
        api.moves = [running];
        await openFor("acme");
        const slow = Promise.withResolvers<unknown>();
        api.getTenantMove.mockReturnValueOnce(slow.promise);
        await nextRound();
        const canceled = {
            ...running,
            status: "canceled" as const,
            requestedOn: LATER,
            finishedOn: LATER
        };
        api.cancelTenantMove.mockReturnValue({ data: canceled, error: null });
        expect(panel.vm.cancelConsequence).toMatch(/^The tenant stays on Default \(Main\)\. /);

        const canceling = panel.cancel();
        expect(panel.vm.isCanceling).toBe(true);
        expect((await canceling).isOk()).toBe(true);
        slow.resolve({ data: { move: running, ...api.catchingUp }, error: null });
        await vi.advanceTimersByTimeAsync(0);

        expect(api.cancelTenantMove.mock.calls).toEqual([
            [{ tenantId: "acme", moveId: "acme-move" }]
        ]);
        expect(panel.vm).toMatchObject({
            canCancel: false,
            isCanceling: false,
            canTryAgain: false
        });
        expect(move()).toMatchObject({
            runsOn: "Default (Main)",
            outcome: {
                type: "warning",
                title: "The move was canceled",
                text: "The tenant stays on Default (Main). Nothing changed for it."
            }
        });
        expect(steps().slice(0, 3)).toEqual([
            "check: done",
            "copy: canceled",
            "verify: notReached"
        ]);
    });

    it("shows that the tenant was switched meanwhile when it's too late to cancel", async () => {
        const { api, panel, openFor, move } = await openPanel([tenantEntry("acme")]);
        api.moves = [moveOf("acme")];
        await openFor("acme");
        api.moves = [moveOf("acme", SWITCHED)];
        api.cancelTenantMove.mockReturnValue(
            apiError("TenantManager/TenantMove/NotCancelable", "It was switched already!")
        );

        const result = await panel.cancel();

        expect(result.error.message).toBe("It was switched already!");
        expect(move().runsOn).toBe("Europe");
        expect(panel.vm).toMatchObject({ canCancel: false, isCanceling: false });
    });

    it("doesn't offer to cancel once the switch began", async () => {
        const { api, panel, openFor } = await openPanel([tenantEntry("acme")]);
        api.moves = [moveOf("acme", { steps: [...BEFORE_SWITCH, stepOf("switch", at(67))] })];
        await openFor("acme");

        expect(panel.vm.canCancel).toBe(false);
    });

    it("says what a failure means before, during and after the switch", async () => {
        const { api, panel, openFor, move, steps } = await openPanel([
            tenantEntry("before"),
            tenantEntry("during"),
            tenantEntry("after")
        ]);
        const failed = { status: "failed" as const, error: failure };
        api.catchingUp = { waitingTasks: 1, catchesUpUntil: at(1028) };
        api.moves = [
            moveOf("before", { ...failed, steps: [stepOf("check")] }),
            moveOf("during", { ...failed, steps: [...BEFORE_SWITCH, stepOf("switch")] }),
            moveOf("after", { ...failed, ...SWITCHED })
        ];

        await openFor("before");
        expect(move()).toMatchObject({
            runsOn: "Default (Main)",
            outcome: {
                type: "danger",
                title: "The move failed before the switch",
                reason: "Slug is taken."
            }
        });
        expect(steps().slice(0, 2)).toEqual(["check: failed", "copy: notReached"]);
        expect(panel.vm.canTryAgain).toBe(true);

        await openFor("during");
        expect(move()).toMatchObject({
            runsOn: null,
            outcome: { title: "The move failed during the switch" }
        });
        expect(panel.vm.canTryAgain).toBe(true);

        await openFor("after");
        expect(move()).toMatchObject({
            runsOn: "Europe",
            outcome: { title: "The move failed after the switch" },
            catchUp: {
                duration: null,
                waitingTasks: "1 background task of the tenant waits until the move is tried again."
            }
        });
        expect(panel.vm.canTryAgain).toBe(true);
    });

    it("tries a failed move again, and follows the new one", async () => {
        const { api, panel, openFor, nextRound, move } = await openPanel([tenantEntry("acme")]);
        api.moves = [moveOf("acme", { status: "failed", error: failure })];
        await openFor("acme");
        const again = moveOf("acme", { id: "again", startedOn: LATER, requestedOn: LATER });
        api.retryTenantMove.mockReturnValue({ data: again, error: null });

        await panel.tryAgain();
        expect(panel.vm).toMatchObject({ canTryAgain: false, canCancel: true });

        api.moves = [{ ...again, ...SWITCHED }];
        await nextRound();
        expect(move().runsOn).toBe("Europe");
    });

    it("can't start over when there is no storage left to move to", async () => {
        const { api, panel, open, openFor, stateOf } = await openPanel(
            [tenantEntry("acme")],
            [storages[0], storages[2]]
        );
        api.moves = [moveOf("acme", { status: "failed", error: failure })];
        await open();
        await openFor("acme");

        expect(panel.vm.canTryAgain).toBe(false);
        expect(stateOf("acme")?.canTryAgain).toBe(false);
    });

    it("shows the rounds also when the list's answers keep overtaking the panel's", async () => {
        const { api, open, openFor, move } = await openPanel([tenantEntry("acme")]);
        const withRounds = (count: number) => ({
            ...SWITCHED,
            roundCount: count,
            rounds: Array.from({ length: count }, (_, index) => roundAt(70 + index, []))
        });
        const shownRounds = () => move().catchUp?.rounds.map(round => round.number);
        // Answers with what was true when it was asked.
        api.getTenantMove.mockImplementation(() => {
            const answer = { data: { move: api.moves[0], ...api.catchingUp }, error: null };
            return new Promise(resolve => setTimeout(() => resolve(answer), 100));
        });
        api.moves = [moveOf("acme", withRounds(1))];

        // From here on, the list asks 50 ms after the panel, and has its answer first.
        await open();
        await vi.advanceTimersByTimeAsync(ROUND_MS - 50);
        await openFor("acme");
        await vi.advanceTimersByTimeAsync(100);
        expect(shownRounds()).toEqual([1]);

        api.moves = [moveOf("acme", withRounds(2))];
        await vi.advanceTimersByTimeAsync(ROUND_MS);
        expect(shownRounds()).toEqual([2, 1]);

        // It finishes between the two requests: the panel's older answer doesn't undo that.
        await vi.advanceTimersByTimeAsync(ROUND_MS - 80);
        api.moves = [
            moveOf("acme", { ...withRounds(3), status: "finished", finishedOn: at(1030) })
        ];
        await vi.advanceTimersByTimeAsync(80);
        expect(move().outcome.title).toBe("The move is finished");
        expect(shownRounds()).toEqual([2, 1]);

        await vi.advanceTimersByTimeAsync(ROUND_MS);
        expect(shownRounds()).toEqual([3, 2, 1]);
    });

    it("keeps what it knows when the API doesn't answer, and recovers", async () => {
        const { api, panel, openFor, nextRound, move } = await openPanel([tenantEntry("acme")]);
        api.moves = [moveOf("acme")];
        await openFor("acme");
        api.getTenantMove.mockReturnValueOnce(apiError("X", "Down."));

        await nextRound();
        expect(panel.vm.error).toBe("Down.");
        expect(move().runsOn).toBe("Default (Main)");

        await nextRound(2);
        expect(panel.vm.error).toBeNull();
    });

    it("stops asking when it's closed, or when there is nothing to find", async () => {
        const { api, panel, openFor, nextRound, timesRead } = await openPanel([
            tenantEntry("acme"),
            tenantEntry("beta")
        ]);
        api.moves = [moveOf("acme")];
        await openFor("acme");
        panel.close();
        expect(panel.vm).toMatchObject({ open: false, move: null });
        await nextRound(5);
        expect(timesRead()).toBe(1);

        await openFor("beta");
        await nextRound(40);
        expect(panel.vm).toMatchObject({ isLoading: false, error: "It was never moved!" });
        expect(timesRead()).toBe(2);
    });

    it("can be opened from the list for a move that ended", async () => {
        const { api, list, open, tenant, openFor, move } = await openPanel([
            tenantEntry("acme"),
            tenantEntry("beta")
        ]);
        api.moves = [moveOf("acme", { ...SWITCHED, status: "finished", finishedOn: at(1030) })];
        await open();
        expect(list.getState(tenant("acme"))).toBeNull();
        expect([list.hasMove(tenant("acme")), list.hasMove(tenant("beta"))]).toEqual([true, false]);

        await openFor("acme");
        expect(move().outcome.title).toBe("The move is finished");
    });
});
