import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import type { TenantMove } from "~/api/domain/TenantMove.js";
import { TenantMoveKeys } from "~/api/domain/TenantMoveKeys.js";
import { TenantMovesRepository } from "~/api/features/TenantMove/abstractions.js";
import { TenantMovesRepository as RepositoryImpl } from "~/api/features/TenantMove/TenantMovesRepository.js";
import { createMemoryStore } from "./createMemoryStore.js";
import { createMove } from "./createMove.js";

const MINUTE = 60_000;

const neverMoved = (count: number) => {
    return Array.from({ length: count }, (_, index) => `never-moved-${index}`);
};

describe("Tenant manager: root's records of the moves of tenants", () => {
    let moves: TenantMovesRepository.Interface;
    let memory: ReturnType<typeof createMemoryStore>;

    const latest = async (tenantId = "acme") => (await moves.getLatest(tenantId)).value!;
    const start = async (move = createMove(), previous: TenantMove | null = null) => {
        expect((await moves.start(move, previous)).value).toBe(true);
        return move;
    };
    const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * MINUTE);

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        memory = createMemoryStore();
        const container = new Container();
        container.registerInstance(GlobalKeyValueStore, memory.store);
        container.register(RepositoryImpl);
        moves = container.resolve(TenantMovesRepository);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("let one of two moves start that are started at the same moment", async () => {
        const results = await Promise.all([
            moves.start(createMove(), null),
            moves.start(createMove(), null)
        ]);
        expect(results.map(result => result.value).sort()).toEqual([false, true]);

        const first = await latest();
        const replaced = await Promise.all([
            moves.start(createMove(), first),
            moves.start(createMove(), first)
        ]);
        expect(replaced.map(result => result.value).sort()).toEqual([false, true]);

        // The ones that didn't start, and the one that was replaced, leave nothing behind.
        expect(memory.records.size).toBe(2);
    });

    it("let only one of a cancel and the switch go ahead", async () => {
        const move = await start();

        const results = await Promise.all([
            moves.changeTurn(move, move.turn.cancel(new Date())),
            moves.changeTurn(move, move.turn.to("switching"))
        ]);

        expect(results.map(result => result.value).sort()).toEqual([false, true]);
    });

    it("get further when the answer to a write got lost, and it was sent again", async () => {
        const move = createMove();
        memory.next.repeats = 2;
        expect((await moves.start(move, null)).value).toBe(true);

        memory.next.repeats = 1;
        expect((await moves.changeTurn(move, move.turn.to("switching"))).value).toBe(true);

        expect((await latest()).turn.phase).toBe("switching");
    });

    it("list the asked tenants' moves, in more than one batch", async () => {
        const tenantIds = Array.from({ length: 25 }, (_, index) => `tenant-${index}`);
        const active = tenantIds.slice(0, 15);
        for (const tenantId of tenantIds) {
            await start(createMove(tenantId));
        }
        later(15);
        for (const tenantId of active) {
            await moves.save(await latest(tenantId));
        }
        later(15);
        await start(createMove("not-asked"));

        const listed = (await moves.listLatest([...tenantIds, "never-moved"])).value;

        expect(listed.map(move => move.tenantId)).toEqual(tenantIds);
        const running = listed.filter(move => move.isRunning(new Date()));
        expect(running.map(move => move.tenantId)).toEqual(active);
    });

    it("read nothing for tenants that were never moved when many are asked for", async () => {
        const move = await start();
        // Every change of a turn has to keep it in the list.
        await moves.hasTurn(move);
        await moves.findRun(move.run);
        await moves.changeTurn(move, move.turn.to("switching"));
        const get = vi.spyOn(memory.store, "get");
        const list = vi.spyOn(memory.store, "list");

        const listed = (await moves.listLatest([...neverMoved(99), "acme"])).value;

        expect(listed.map(move => move.id)).toEqual([move.id]);
        expect(list).toHaveBeenCalledTimes(1);
        expect(get.mock.calls).toEqual([[TenantMoveKeys.move(move.id)]]);
    });

    it("list the moves of tenants whose turns are on different pages", async () => {
        const all = Array.from({ length: 1005 }, (_, index) => `tenant-${1000 + index}`);
        for (const tenantId of all) {
            await moves.start(createMove(tenantId), null);
        }
        const asked = [...all.slice(0, 10), ...all.slice(-10)];

        const listed = (await moves.listLatest(asked)).value;

        expect(listed.map(move => move.tenantId)).toEqual(asked);
    });

    it("find the new move of one of many tenants when it's replaced after the turns were listed", async () => {
        const old = await start();
        await start(createMove("deleted"));
        const replacement = createMove();
        const { list } = memory.store;
        memory.store.list = async params => {
            const page = await list<any>(params);
            await moves.start(replacement, old);
            await moves.forgetTenant("deleted");
            return page;
        };

        const listed = await moves.listLatest(["acme", "deleted", ...neverMoved(20)]);

        expect(listed.value.map(move => move.id)).toEqual([replacement.id]);
    });

    it("find the new move when the old one is replaced while it's being read", async () => {
        const old = await start();
        const { get } = memory.store;
        const replacement = createMove();
        let isReplaced = false;
        memory.store.get = async (key, options) => {
            const found = await get<any>(key, options);
            if (!isReplaced) {
                // Between the read of the turn and the read of the move it names.
                isReplaced = true;
                await moves.start(replacement, old);
            }
            return found;
        };

        const listed = await moves.listLatest(["acme"]);

        expect(listed.value.map(move => move.id)).toEqual([replacement.id]);
    });

    it("find the move of a run in every phase, until another run may go on with it", async () => {
        const move = await start();
        const find = async () => (await moves.findRun(move.run)).value;
        expect(await find()).toMatchObject({ status: "current", move: { id: move.id } });
        await moves.changeTurn(move, move.turn.to("switching"));
        expect(await find()).toMatchObject({ status: "current" });

        const failed = (await latest()).turn.to("failed");
        await moves.changeTurn(await latest(), failed);
        expect(await find()).toEqual({ status: "superseded" });

        later(1);
        await moves.changeTurn(await latest(), failed.tryAgain(new Date()));
        expect(await find()).toEqual({ status: "superseded" });
        const again = await latest();
        expect((await moves.findRun(again.run)).value).toMatchObject({ status: "current" });
    });

    it("don't hand out what was read before the switch once the tenant was switched", async () => {
        const move = await start();
        // DynamoDB can answer with what the record had before.
        await moves.changeTurn(move, move.turn.to("catchingUp"));
        expect((await moves.findRun(move.run)).value).toEqual({ status: "outdated" });

        await moves.save(move.markSwitched(new Date()));
        expect((await moves.findRun(move.run)).value).toMatchObject({ status: "current" });
    });

    it("forget a deleted tenant's moves, and end a running one", async () => {
        const move = await start();
        await moves.forgetTenant("acme");

        expect((await moves.hasTurn(move)).value).toBe(false);
        // Its task doesn't bring it back.
        expect((await moves.save(move)).value).toBe(false);
        expect(await latest()).toBeNull();
        expect(memory.records.size).toBe(0);
        expect((await moves.forgetTenant("never-moved")).isOk()).toBe(true);
    });
});
