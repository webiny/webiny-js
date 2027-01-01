import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { DateFormatter } from "@webiny/app-admin/features/dateFormatter/abstractions.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms/types.js";
import type { FollowedMoveData } from "~/admin/domain/FollowedMove.js";
import { LiveUpdates } from "~/admin/LiveUpdates/abstractions.js";
import { LiveUpdatesFeature } from "~/admin/LiveUpdates/feature.js";
import { TenantMovesFeature } from "~/admin/TenantMoves/feature.js";
import { TenantStoragesFeature } from "~/admin/TenantStorages/feature.js";
import type { TenantStorageOption } from "~/admin/TenantStorages/abstractions.js";
import type { TenantEntry } from "~/admin/types.js";
import type { TenantMoveStep } from "~/shared/TenantMoveRecord.js";

export const ROUND_MS = 3000;

export const storages: TenantStorageOption[] = [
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

export const tenantEntry = (entryId: string, values: Record<string, unknown> = {}) =>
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

export const STARTED = "2026-12-28T10:00:00.000Z";
export const LATER = "2026-12-28T11:00:00.000Z";

/* A step that is done, or without an end, the one a move is at. */
export const stepOf = (
    name: TenantMoveStep["name"],
    startedOn = STARTED,
    finishedOn: string | null = null
): TenantMoveStep => ({ name, startedOn, finishedOn });

type TestMove = FollowedMoveData["move"];

export const moveOf = (tenantId: string, values: Partial<TestMove> = {}): TestMove => ({
    id: `${tenantId}-move`,
    tenantId,
    source: "main",
    target: "eu",
    status: "running",
    startedOn: STARTED,
    requestedOn: STARTED,
    switchedOn: null,
    finishedOn: null,
    steps: [stepOf("check")],
    copied: [],
    roundCount: 0,
    report: null,
    rounds: [],
    conflicts: { count: 0, first: [] },
    error: null,
    ...values
});

export const failure = { code: "X", message: "Slug is taken." };

export const apiError = (code: string, message: string) => ({
    data: null,
    error: { code, message }
});

type Variables = Record<string, any>;

// The admin's features over an API whose answers a test can change.
export async function setup(entries: CmsContentEntry[], declared = storages) {
    const api = {
        moves: [] as TestMove[],
        catchingUp: { waitingTasks: 0, catchesUpUntil: null as string | null },
        listTenantMoves: vi.fn(({ tenantIds }: Variables): unknown => ({
            data: api.moves.filter(move => tenantIds.includes(move.tenantId)),
            error: null
        })),
        getTenantMove: vi.fn(({ tenantId }: Variables): unknown => {
            const move = api.moves.find(move => move.tenantId === tenantId);
            return move
                ? { data: { move, ...api.catchingUp }, error: null }
                : apiError("TenantManager/TenantMove/NotFound", "It was never moved!");
        }),
        moveTenantToStorage: vi.fn((_: Variables): unknown => ({ data: null, error: null })),
        cancelTenantMove: vi.fn((_: Variables): unknown => ({ data: null, error: null })),
        retryTenantMove: vi.fn((_: Variables): unknown => ({ data: null, error: null })),
        listStorages: vi.fn((): unknown => ({ data: { storages: declared }, error: null }))
    };
    const operations = [
        "listTenantMoves",
        "getTenantMove",
        "moveTenantToStorage",
        "cancelTenantMove",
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
    // The same everywhere, whatever the locale and time zone of the computer.
    container.registerInstance(DateFormatter, {
        format: (date, options) => {
            const iso = new Date(date).toISOString().replace("T", " ");
            const hasDate = !options || !("day" in options);
            return iso.slice(hasDate ? 0 : 11, options?.second ? 19 : 16);
        }
    });
    LiveUpdatesFeature.register(container);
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
        panel: features.panelPresenter,
        /* The websocket, which doesn't work until a test connects it. */
        live: container.resolve(LiveUpdates),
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
