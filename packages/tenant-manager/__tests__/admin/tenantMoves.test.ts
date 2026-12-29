import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms/types.js";
import type { TenantMoveSummary } from "~/admin/domain/TenantMove.js";
import { TenantMovesFeature } from "~/admin/TenantMoves/feature.js";
import { TenantStoragesFeature } from "~/admin/TenantStorages/feature.js";
import type { TenantStorageOption } from "~/admin/TenantStorages/abstractions.js";
import type { TenantEntry } from "~/admin/types.js";

const ROUND_MS = 3000;

const storages: TenantStorageOption[] = [
    {
        id: "main",
        label: "Default (Main)",
        type: "postgres",
        isDefault: true,
        retired: false,
        canMoveTenantsFrom: true,
        canMoveTenantsTo: true
    },
    {
        id: "eu",
        label: "Europe",
        type: "postgres",
        isDefault: false,
        retired: false,
        canMoveTenantsFrom: true,
        canMoveTenantsTo: true
    },
    {
        id: "old",
        label: "Old (retired)",
        type: "postgres",
        isDefault: false,
        retired: true,
        canMoveTenantsFrom: true,
        canMoveTenantsTo: false
    }
];

const tenantEntry = (entryId: string, values: Record<string, unknown> = {}) =>
    ({
        id: `${entryId}#0001`,
        entryId,
        values: {
            name: entryId.toUpperCase(),
            isInstalled: true,
            status: "enabled",
            extensions: { storage: "main" },
            ...values
        }
    }) as unknown as CmsContentEntry;

const STARTED = "2026-12-28T10:00:00.000Z";
const LATER = "2026-12-28T11:00:00.000Z";

const moveOf = (tenantId: string, values: Partial<TenantMoveSummary> = {}): TenantMoveSummary => ({
    id: `${tenantId}-move`,
    tenantId,
    source: "main",
    target: "eu",
    status: "running",
    startedOn: STARTED,
    requestedOn: STARTED,
    switchedOn: null,
    error: null,
    ...values
});

const failure = { code: "X", message: "Slug is taken." };

const apiError = (code: string, message: string) => ({ data: null, error: { code, message } });

type Variables = Record<string, any>;

// The admin's features over an API whose answers a test can change.
async function setup(entries: CmsContentEntry[], declared = storages) {
    const api = {
        moves: [] as TenantMoveSummary[],
        listTenantMoves: vi.fn(({ tenantIds }: Variables): unknown => ({
            data: api.moves.filter(move => tenantIds.includes(move.tenantId)),
            error: null
        })),
        moveTenantToStorage: vi.fn((_: Variables): unknown => ({ data: null, error: null })),
        retryTenantMove: vi.fn((_: Variables): unknown => ({ data: null, error: null })),
        listStorages: vi.fn((): unknown => ({ data: { storages: declared }, error: null }))
    };
    const operations = [
        "listTenantMoves",
        "moveTenantToStorage",
        "retryTenantMove",
        "listStorages"
    ] as const;

    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async ({ query, variables }: { query: string; variables?: Variables }) => {
            const operation = operations.find(name => new RegExp(`\\b${name}\\b`).test(query))!;
            return { tenantManager: { [operation]: api[operation](variables ?? {}) } };
        }
    } as unknown as MainGraphQLClient.Interface);
    const cache = new ListCache<CmsContentEntry>("entryId");
    cache.setItems(entries);
    container.registerInstance(ContentEntriesCacheProvider, { get: () => cache });
    TenantStoragesFeature.register(container);
    TenantMovesFeature.register(container);

    TenantStoragesFeature.resolve(container).listPresenter.init();
    await vi.advanceTimersByTimeAsync(0);

    const features = TenantMovesFeature.resolve(container);
    const tenant = (id: string) =>
        cache.getItem(item => item.entryId === id) as unknown as TenantEntry;
    return {
        api,
        cache,
        tenant,
        list: features.listPresenter,
        change: features.changePresenter,
        storageOf: (id: string) => tenant(id).values.extensions?.storage,
        stateOf: (id: string) => features.listPresenter.getState(tenant(id)),
        askedFor: () => api.listTenantMoves.mock.calls.map(([variables]) => variables.tenantIds),
        open: async () => {
            features.listPresenter.init();
            await vi.advanceTimersByTimeAsync(0);
        },
        nextRound: (rounds = 1) => vi.advanceTimersByTimeAsync(rounds * ROUND_MS)
    };
}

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
            detail: null,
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
            detail: "The latest changes are still arriving from Default (Main).",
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
