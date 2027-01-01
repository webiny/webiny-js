/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError } from "./setupTenantMoves.js";
import { failure } from "./setupTenantMoves.js";
import { LATER } from "./setupTenantMoves.js";
import { moveOf } from "./setupTenantMoves.js";
import { setup } from "./setupTenantMoves.js";
import { STARTED } from "./setupTenantMoves.js";
import { stepOf } from "./setupTenantMoves.js";
import { storages } from "./setupTenantMoves.js";
import { tenantEntry } from "./setupTenantMoves.js";
import { TENANT_MOVE_CHANGED_ACTION } from "~/shared/liveUpdateActions.js";
import { TENANT_MOVE_PROGRESSED_ACTION } from "~/shared/liveUpdateActions.js";
import { TENANT_MOVE_STARTED_ACTION } from "~/shared/liveUpdateActions.js";

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("Tenant Manager — the state of a tenant's move in the list", () => {
    it("follows a move by itself until it's finished", async () => {
        const { api, open, nextRound, stateOf, storageOf, askedFor } = await setup([
            tenantEntry("acme"),
            tenantEntry("beta")
        ]);
        api.moves = [moveOf("acme")];

        await open();
        expect(stateOf("acme")).toEqual({
            status: "moving",
            label: "Moving to Europe",
            detail: "Checking the new storage",
            canTryAgain: false,
            isTryingAgain: false
        });
        expect(storageOf("acme")).toBe("main");
        expect(stateOf("beta")).toBeNull();

        api.moves = [moveOf("acme", { switchedOn: LATER })];
        await nextRound();
        expect(stateOf("acme")).toMatchObject({
            status: "catchingUp",
            label: "Catching up",
            detail: "Changes made during the copy are still arriving from Default (Main).",
            canTryAgain: false
        });
        // The list was loaded before the switch.
        expect([storageOf("acme"), storageOf("beta")]).toEqual(["eu", "main"]);

        api.moves = [moveOf("acme", { switchedOn: LATER, status: "finished" })];
        await nextRound();
        expect(stateOf("acme")).toBeNull();

        await nextRound();
        // All the tenants once, then only the one being moved, until it's finished.
        expect(askedFor()).toEqual([["acme", "beta"], ["acme"], ["acme"]]);
    });

    it("shows a move that somebody else started as soon as the API says so, and follows it", async () => {
        const { api, live, open, nextRound, stateOf, askedFor } = await setup([
            tenantEntry("acme"),
            tenantEntry("beta")
        ]);
        live.setConnected(true);
        await open();
        const hear = async (action: string) => {
            api.listTenantMoves.mockClear();
            live.receive(action);
            await vi.advanceTimersByTimeAsync(0);
            return askedFor();
        };

        // No tenant is being moved, as far as the page knows.
        expect(await hear(TENANT_MOVE_CHANGED_ACTION)).toEqual([]);

        api.moves = [moveOf("acme")];
        expect(await hear(TENANT_MOVE_STARTED_ACTION)).toEqual([["acme", "beta"]]);
        expect(stateOf("acme")).toMatchObject({ detail: "Checking the new storage" });

        api.moves = [moveOf("acme", { switchedOn: LATER })];
        expect(await hear(TENANT_MOVE_CHANGED_ACTION)).toEqual([["acme"]]);
        expect(stateOf("acme")).toMatchObject({ status: "catchingUp" });

        // Once more, in case the answer was a moment behind, and then only every 30 seconds.
        await nextRound();
        expect(askedFor()).toHaveLength(2);
        await nextRound(9);
        expect(askedFor()).toHaveLength(2);
        await nextRound();
        expect(askedFor()).toHaveLength(3);

        // Without the websocket it's every 3 seconds again.
        live.setConnected(false);
        await nextRound(3);
        expect(askedFor()).toHaveLength(6);
    });

    it("looks for a new move again when the API's list didn't have it yet", async () => {
        const { api, live, open, nextRound, stateOf } = await setup([tenantEntry("acme")]);
        live.setConnected(true);
        await open();
        live.receive(TENANT_MOVE_STARTED_ACTION);
        await vi.advanceTimersByTimeAsync(0);
        expect(stateOf("acme")).toBeNull();

        api.moves = [moveOf("acme")];
        await nextRound();
        expect(stateOf("acme")).toMatchObject({ status: "moving" });
    });

    it("looks for moves of all tenants after a reconnect, and when the window gets focus", async () => {
        const { api, live, open, stateOf, askedFor } = await setup([
            tenantEntry("acme"),
            tenantEntry("beta")
        ]);
        await open();
        api.moves = [moveOf("acme")];
        live.setConnected(true);
        await vi.advanceTimersByTimeAsync(0);
        expect(stateOf("acme")).toMatchObject({ status: "moving" });

        window.dispatchEvent(new Event("focus"));
        await vi.advanceTimersByTimeAsync(0);
        expect(askedFor()).toEqual([
            ["acme", "beta"],
            ["acme", "beta"],
            ["acme", "beta"]
        ]);
    });

    it("reads once more for a message that comes during a read, and keeps one that fails", async () => {
        const { api, live, open, nextRound, stateOf } = await setup([tenantEntry("acme")]);
        live.setConnected(true);
        await open();
        api.listTenantMoves.mockClear();

        live.receive(TENANT_MOVE_STARTED_ACTION);
        live.receive(TENANT_MOVE_STARTED_ACTION);
        live.receive(TENANT_MOVE_STARTED_ACTION);
        await vi.advanceTimersByTimeAsync(0);
        expect(api.listTenantMoves).toHaveBeenCalledTimes(2);

        api.listTenantMoves.mockReturnValueOnce(apiError("Some/Error", "Down."));
        api.moves = [moveOf("acme")];
        live.receive(TENANT_MOVE_STARTED_ACTION);
        await vi.advanceTimersByTimeAsync(0);
        expect(stateOf("acme")).toBeNull();
        // After the wait that follows a failure.
        await nextRound(3);
        expect(stateOf("acme")).toMatchObject({ status: "moving" });
    });

    it("looks at all tenants only twice for a new move, also while it gets further all the time", async () => {
        const { api, live, open, askedFor } = await setup([
            tenantEntry("acme"),
            tenantEntry("beta")
        ]);
        live.setConnected(true);
        await open();
        api.listTenantMoves.mockClear();
        api.moves = [moveOf("acme")];

        live.receive(TENANT_MOVE_STARTED_ACTION);
        for (let count = 0; count < 10; count++) {
            await vi.advanceTimersByTimeAsync(2000);
            live.receive(TENANT_MOVE_PROGRESSED_ACTION);
        }

        const asksForAll = askedFor().filter(ids => ids.length === 2);
        expect(asksForAll).toHaveLength(2);
    });

    it("asks every 3 seconds at most while moves get further, but at once about another step", async () => {
        const { api, live, open, nextRound, stateOf, askedFor } = await setup([
            tenantEntry("acme"),
            tenantEntry("beta")
        ]);
        api.moves = [moveOf("acme"), moveOf("beta")];
        live.setConnected(true);
        await open();
        await nextRound(5);
        api.listTenantMoves.mockClear();

        // The first one after a quiet time doesn't wait.
        live.receive(TENANT_MOVE_PROGRESSED_ACTION);
        await vi.advanceTimersByTimeAsync(0);
        expect(askedFor()).toHaveLength(1);

        // 5 messages a second, for 30 seconds.
        for (let count = 0; count < 150; count++) {
            await vi.advanceTimersByTimeAsync(200);
            live.receive(TENANT_MOVE_PROGRESSED_ACTION);
        }
        expect(askedFor().length).toBeGreaterThanOrEqual(9);
        expect(askedFor().length).toBeLessThanOrEqual(11);

        await vi.advanceTimersByTimeAsync(200);
        api.listTenantMoves.mockClear();
        api.moves = [moveOf("acme", { switchedOn: LATER }), moveOf("beta")];
        live.receive(TENANT_MOVE_CHANGED_ACTION);
        await vi.advanceTimersByTimeAsync(0);
        expect(askedFor()).toHaveLength(1);
        expect(stateOf("acme")).toMatchObject({ status: "catchingUp" });
    });

    it("doesn't ask on a hidden page, until it's shown again", async () => {
        const { api, open, nextRound, stateOf } = await setup([tenantEntry("acme")]);
        api.moves = [moveOf("acme")];
        await open();
        const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
        api.moves = [moveOf("acme", { switchedOn: LATER })];
        await nextRound(5);
        expect(api.listTenantMoves).toHaveBeenCalledTimes(1);

        hidden.mockRestore();
        document.dispatchEvent(new Event("visibilitychange"));
        await vi.advanceTimersByTimeAsync(0);
        expect(stateOf("acme")).toMatchObject({ status: "catchingUp" });
    });

    it("shows the step a move is at, and how much is copied", async () => {
        const { api, open, nextRound, stateOf } = await setup([tenantEntry("acme")]);
        const copied = (users: number | null, entries: [number, number]) => [
            { kind: "core/users", label: "users", done: users ?? 0, total: users },
            { kind: "cms/entries", label: "entries", done: entries[0], total: entries[1] }
        ];
        const steps = [stepOf("check", STARTED, LATER), stepOf("copy", LATER)];
        api.moves = [moveOf("acme", { steps, copied: copied(null, [299, 600]) })];
        await open();
        expect(stateOf("acme")?.detail).toBe("Copying the data: 49%");

        // How many users there are isn't known yet.
        api.moves = [moveOf("acme", { steps, copied: copied(null, [600, 600]) })];
        await nextRound();
        expect(stateOf("acme")?.detail).toBe("Copying the data: 99%");

        api.moves = [
            moveOf("acme", {
                steps: [...steps, stepOf("verify", LATER)],
                copied: copied(3, [600, 600])
            })
        ];
        await nextRound();
        expect(stateOf("acme")?.detail).toBe("Checking the copied data");

        api.moves = [moveOf("acme", { switchedOn: LATER, roundCount: 1 })];
        await nextRound();
        expect(stateOf("acme")?.detail).toBe("Changes made during the copy have arrived.");
    });

    it("shows why a move failed on either side of the switch, and nothing about a canceled one", async () => {
        const { api, open, stateOf } = await setup([
            tenantEntry("acme"),
            tenantEntry("beta"),
            tenantEntry("canceled")
        ]);
        api.moves = [
            moveOf("acme", { status: "failed", error: failure }),
            moveOf("beta", { status: "failed", error: failure, switchedOn: LATER }),
            moveOf("canceled", { status: "canceled" })
        ];

        await open();

        const failed = { status: "failed", detail: "Slug is taken.", canTryAgain: true };
        expect(stateOf("acme")).toMatchObject({ ...failed, label: "Move to Europe failed" });
        expect(stateOf("beta")).toMatchObject({ ...failed, label: "Catching up failed" });
        expect(stateOf("canceled")).toBeNull();
    });

    it("lets a move that failed in the middle of the switch only go on", async () => {
        const { api, list, tenant, open, stateOf } = await setup([
            // The storage it may still be on can't be moved from any more.
            tenantEntry("acme", { extensions: { storage: "gone" } })
        ]);
        api.moves = [
            moveOf("acme", { status: "failed", error: failure, steps: [stepOf("switch")] })
        ];
        await open();

        expect(stateOf("acme")).toMatchObject({ status: "failed", canTryAgain: true });
        expect(list.hasUnfinishedMove(tenant("acme"))).toBe(true);
    });

    it("asks for the tenants listed later, and never for root or one that isn't installed", async () => {
        const { cache, open, askedFor } = await setup([
            tenantEntry("root"),
            tenantEntry("draft", { isInstalled: false }),
            tenantEntry("acme")
        ]);
        await open();

        cache.addItems([tenantEntry("beta")]);
        await vi.advanceTimersByTimeAsync(0);

        expect(askedFor()).toEqual([["acme"], ["beta"]]);
    });

    it("asks for at most 100 tenants at once", async () => {
        const entries = Array.from({ length: 150 }, (_, index) => tenantEntry(`tenant-${index}`));
        const { open, askedFor } = await setup(entries);

        await open();

        expect(askedFor().map(ids => ids.length)).toEqual([100, 50]);
    });

    it("asks again after a failure, less and less often until it works", async () => {
        const { api, open, nextRound, stateOf, askedFor } = await setup([tenantEntry("acme")]);
        api.moves = [moveOf("acme")];
        const answer = api.listTenantMoves.getMockImplementation()!;
        api.listTenantMoves.mockImplementation(() => apiError("X", "Down."));

        await open();
        expect(askedFor()).toHaveLength(1);
        await nextRound();
        expect(askedFor()).toHaveLength(1);
        // After 6, 12, 24 and 48 seconds, then every minute.
        for (const [index, rounds] of [1, 4, 8, 16, 20, 20].entries()) {
            await nextRound(rounds);
            expect(askedFor()).toHaveLength(index + 2);
        }

        api.listTenantMoves.mockImplementation(answer);
        await nextRound(20);
        expect(stateOf("acme")?.status).toBe("moving");
        const asked = askedFor().length;
        await nextRound(2);
        expect(askedFor()).toHaveLength(asked + 2);
    });

    it("asks again only for the part that failed", async () => {
        const entries = Array.from({ length: 150 }, (_, index) => tenantEntry(`tenant-${index}`));
        const { api, open, nextRound, askedFor } = await setup(entries);
        api.listTenantMoves.mockReturnValueOnce(apiError("X", "Down."));

        await open();
        await nextRound(2);

        expect(askedFor().map(ids => ids.length)).toEqual([100, 50, 100]);
        expect(askedFor()[2]).toEqual(askedFor()[0]);
    });

    it("stops asking when the user may not move tenants", async () => {
        const { api, cache, open, nextRound, askedFor } = await setup([tenantEntry("acme")]);
        api.listTenantMoves.mockReturnValue(
            apiError("Security/Identity/NotAuthorized", "Not authorized!")
        );

        await open();
        cache.addItems([tenantEntry("beta")]);
        await nextRound(40);

        expect(askedFor()).toHaveLength(1);
    });

    it("stops asking when the list closes, and starts over when it opens again", async () => {
        const { api, list, open, nextRound, askedFor } = await setup([tenantEntry("acme")]);
        api.moves = [moveOf("acme")];
        await open();

        list.dispose();
        await nextRound();
        expect(askedFor()).toHaveLength(1);

        await open();
        expect(askedFor()).toHaveLength(2);
    });
});

describe("Tenant Manager — changing a tenant's storage", () => {
    it("is offered only to an installed tenant that has a storage to move to", async () => {
        const { list, tenant } = await setup([
            tenantEntry("root"),
            tenantEntry("draft", { isInstalled: false }),
            tenantEntry("acme")
        ]);
        expect(list.canBeMoved(tenant("root"))).toBe(false);
        expect(list.canBeMoved(tenant("draft"))).toBe(false);
        expect(list.canBeMoved(tenant("acme"))).toBe(true);

        const noTarget = await setup([tenantEntry("acme")], [storages[0], storages[2]]);
        expect(noTarget.list.canBeMoved(noTarget.tenant("acme"))).toBe(false);

        const sqlite = { ...storages[0], canMoveTenantsFrom: false, canMoveTenantsTo: false };
        const onSqlite = await setup(
            [tenantEntry("acme"), tenantEntry("unnamed", { extensions: {} })],
            [sqlite, storages[1]]
        );
        expect(onSqlite.list.canBeMoved(onSqlite.tenant("acme"))).toBe(false);
        expect(onSqlite.list.canBeMoved(onSqlite.tenant("unnamed"))).toBe(false);

        const removed = await setup([tenantEntry("acme", { extensions: { storage: "gone" } })]);
        expect(removed.list.canBeMoved(removed.tenant("acme"))).toBe(false);
    });

    it("takes a tenant whose entry names no storage as one on the default storage", async () => {
        const unnamed = tenantEntry("acme", { extensions: {} });
        const { change, tenant } = await setup([unnamed]);

        change.open(tenant("acme"));
        expect(change.vm).toMatchObject({
            targets: [{ value: "eu", label: "Europe" }],
            selected: "eu"
        });

        const noTarget = await setup([unnamed], [storages[0], storages[2]]);
        expect(noTarget.list.canBeMoved(noTarget.tenant("acme"))).toBe(false);
    });

    it("lists the other storages, without a retired one", async () => {
        const { change, tenant } = await setup([
            tenantEntry("acme"),
            tenantEntry("beta", { extensions: { storage: "old" } })
        ]);

        change.open(tenant("acme"));
        expect(change.vm).toMatchObject({
            open: true,
            title: 'Change the storage of "ACME"',
            targets: [{ value: "eu", label: "Europe" }],
            selected: "eu",
            canSubmit: true
        });

        change.open(tenant("beta"));
        expect(change.vm.targets.map(target => target.value)).toEqual(["main", "eu"]);
        expect(change.vm).toMatchObject({ selected: null, canSubmit: false });
        change.select("main");
        expect(change.vm.canSubmit).toBe(true);
    });

    it("starts the move, shows it in the list and follows it", async () => {
        const { api, change, list, tenant, open, nextRound, stateOf } = await setup([
            tenantEntry("acme")
        ]);
        await open();
        const started = moveOf("acme");
        api.moveTenantToStorage.mockReturnValue({ data: started, error: null });

        change.open(tenant("acme"));
        await change.submit();

        expect(api.moveTenantToStorage).toHaveBeenCalledWith({ tenantId: "acme", storage: "eu" });
        expect(change.vm.open).toBe(false);
        expect(stateOf("acme")?.status).toBe("moving");
        expect(list.hasUnfinishedMove(tenant("acme"))).toBe(true);

        api.moves = [{ ...started, status: "finished", switchedOn: LATER }];
        await nextRound();
        expect(stateOf("acme")).toBeNull();
        expect(list.hasUnfinishedMove(tenant("acme"))).toBe(false);
    });

    it("keeps showing a move that just started when the API's list is still behind", async () => {
        const { api, change, tenant, open, nextRound, stateOf } = await setup([
            tenantEntry("acme")
        ]);
        api.moves = [moveOf("acme", { id: "first", status: "failed" })];
        await open();
        api.moveTenantToStorage.mockReturnValue({
            data: moveOf("acme", { id: "second", startedOn: LATER, requestedOn: LATER }),
            error: null
        });
        change.open(tenant("acme"));
        await change.submit();

        await nextRound();
        expect(stateOf("acme")?.status).toBe("moving");
        api.moves = [];
        await nextRound();
        expect(stateOf("acme")?.status).toBe("moving");
    });

    it("stays open with the reason when the move can't start, and shows the move someone else started", async () => {
        const { api, change, tenant, open, stateOf } = await setup([tenantEntry("acme")]);
        await open();
        api.moves = [moveOf("acme")];
        api.moveTenantToStorage.mockReturnValue(
            apiError("TenantManager/TenantMove/Running", "It is being moved already!")
        );

        change.open(tenant("acme"));
        await change.submit();

        expect(change.vm).toMatchObject({
            open: true,
            error: "It is being moved already!",
            submitting: false
        });
        expect(stateOf("acme")?.status).toBe("moving");
    });

    it("says why the last move failed, and picks the same storage again", async () => {
        const { api, change, tenant, open } = await setup([
            tenantEntry("acme", { extensions: { storage: "old" } })
        ]);
        api.moves = [moveOf("acme", { status: "failed", error: failure })];
        await open();

        change.open(tenant("acme"));

        expect(change.vm).toMatchObject({ lastFailure: "Slug is taken.", selected: "eu" });
    });
});

describe("Tenant Manager — trying a tenant's move again", () => {
    const failed = moveOf("acme", { status: "failed", error: failure });

    it("shows a new move that started over, not the failed one the API still lists", async () => {
        const { api, list, tenant, open, nextRound, stateOf } = await setup([tenantEntry("acme")]);
        api.moves = [failed];
        await open();
        const answer = Promise.withResolvers<unknown>();
        api.retryTenantMove.mockReturnValue(answer.promise);

        const trying = list.tryAgain(tenant("acme"));
        expect(stateOf("acme")).toMatchObject({ status: "failed", isTryingAgain: true });
        // Pressed twice.
        await list.tryAgain(tenant("acme"));
        answer.resolve({
            data: moveOf("acme", { id: "again", startedOn: LATER, requestedOn: LATER }),
            error: null
        });
        expect((await trying).isOk()).toBe(true);

        expect(api.retryTenantMove.mock.calls).toEqual([
            [{ tenantId: "acme", moveId: "acme-move" }]
        ]);
        await nextRound();
        expect(stateOf("acme")).toMatchObject({ status: "moving", isTryingAgain: false });
    });

    it("goes on with the same move after the switch, and keeps the tenant from being moved", async () => {
        const { api, list, tenant, open, nextRound, stateOf } = await setup([tenantEntry("acme")]);
        const stuck = { ...failed, switchedOn: STARTED };
        api.moves = [stuck];
        await open();
        expect(list.hasUnfinishedMove(tenant("acme"))).toBe(true);
        api.retryTenantMove.mockReturnValue({
            data: { ...stuck, status: "running", error: null, requestedOn: LATER },
            error: null
        });

        await list.tryAgain(tenant("acme"));
        await nextRound();

        expect(stateOf("acme")?.status).toBe("catchingUp");
    });

    it("shows what somebody else did meanwhile when it can't be tried again", async () => {
        const { api, list, tenant, open, stateOf } = await setup([tenantEntry("acme")]);
        api.moves = [failed];
        await open();
        api.moves = [moveOf("acme", { id: "theirs", startedOn: LATER, requestedOn: LATER })];
        api.retryTenantMove.mockReturnValue(
            apiError("TenantManager/TenantMove/NotLatest", "This isn't the latest move!")
        );

        const result = await list.tryAgain(tenant("acme"));

        expect(result.error.message).toBe("This isn't the latest move!");
        expect(stateOf("acme")).toMatchObject({ status: "moving", isTryingAgain: false });
    });
});
