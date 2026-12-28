import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { DateFormatterFeature } from "@webiny/app-admin/features/dateFormatter/feature.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms/types.js";
import { StorageCopiesFeature } from "~/admin/StorageCopies/feature.js";
import { TenantStoragesFeature } from "~/admin/TenantStorages/feature.js";
import type { TenantStorageOption } from "~/admin/TenantStorages/abstractions.js";
import type { TenantEntry } from "~/admin/types.js";
import type { StorageCopyRecord } from "~/shared/StorageCopyRecord.js";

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

const copyOf = (tenantId: string, values: Partial<StorageCopyRecord> = {}): StorageCopyRecord => ({
    id: `${tenantId}-copy`,
    tenantId,
    source: "main",
    target: "eu",
    status: "copying",
    startedOn: "2026-12-28T10:00:00.000Z",
    finishedOn: null,
    switchedOn: null,
    error: null,
    report: null,
    ...values
});

const apiError = (code: string, message: string) => ({ data: null, error: { code, message } });

type Variables = Record<string, any>;

// The admin's features over an API whose answers a test can change.
async function setup(entries: CmsContentEntry[], declared = storages) {
    const api = {
        copies: [] as StorageCopyRecord[],
        listStorageCopies: vi.fn(({ tenantIds }: Variables): unknown => ({
            data: api.copies.filter(copy => tenantIds.includes(copy.tenantId)),
            error: null
        })),
        copyTenantToStorage: vi.fn((_: Variables): unknown => ({ data: null, error: null })),
        switchTenantStorage: vi.fn((_: Variables): unknown => ({ data: null, error: null })),
        listStorages: vi.fn((): unknown => ({ data: { storages: declared }, error: null }))
    };
    const operations = [
        "listStorageCopies",
        "copyTenantToStorage",
        "switchTenantStorage",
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
    DateFormatterFeature.register(container);
    TenantStoragesFeature.register(container);
    StorageCopiesFeature.register(container);

    TenantStoragesFeature.resolve(container).listPresenter.init();
    await vi.advanceTimersByTimeAsync(0);

    const features = StorageCopiesFeature.resolve(container);
    const tenant = (id: string) =>
        cache.getItem(item => item.entryId === id) as unknown as TenantEntry;
    return {
        api,
        cache,
        tenant,
        list: features.listPresenter,
        change: features.changePresenter,
        switching: features.switchPresenter,
        storageOf: (id: string) => tenant(id).values.extensions?.storage,
        stateOf: (id: string) => features.listPresenter.getState(tenant(id)),
        askedFor: () => api.listStorageCopies.mock.calls.map(([variables]) => variables.tenantIds),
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

describe("Tenant Manager — the state of a tenant's copy in the list", () => {
    it("shows by itself that a copy is running, and then that it waits for the switch", async () => {
        const { api, open, nextRound, stateOf, askedFor } = await setup([
            tenantEntry("acme"),
            tenantEntry("beta")
        ]);
        api.copies = [copyOf("acme")];

        await open();
        expect(stateOf("acme")).toMatchObject({
            status: "copying",
            label: "Copying to Europe",
            canSwitch: false,
            canCopyAgain: false
        });
        expect(stateOf("beta")).toBeNull();

        api.copies = [copyOf("acme", { status: "copied" })];
        await nextRound();
        expect(stateOf("acme")).toEqual({
            status: "copied",
            label: "Copied to Europe",
            detail: "Waiting for the switch",
            canSwitch: true,
            canCopyAgain: true
        });

        await nextRound();
        // All the tenants once, then only the one being copied, until its copy ends.
        expect(askedFor()).toEqual([["acme", "beta"], ["acme"]]);
    });

    it("shows why a copy failed, and nothing about one that was switched to", async () => {
        const { api, open, stateOf } = await setup([tenantEntry("acme"), tenantEntry("beta")]);
        api.copies = [
            copyOf("acme", { status: "failed", error: { code: "X", message: "Slug is taken." } }),
            copyOf("beta", { status: "switched" })
        ];

        await open();

        expect(stateOf("acme")).toEqual({
            status: "failed",
            label: "Copy to Europe failed",
            detail: "Slug is taken.",
            canSwitch: false,
            canCopyAgain: true
        });
        expect(stateOf("beta")).toBeNull();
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
        api.copies = [copyOf("acme")];
        const answer = api.listStorageCopies.getMockImplementation()!;
        api.listStorageCopies.mockImplementation(() => apiError("X", "Down."));

        await open();
        expect(askedFor()).toHaveLength(1);
        await nextRound();
        expect(askedFor()).toHaveLength(1);
        // After 6, 12, 24 and 48 seconds, then every minute.
        for (const [index, rounds] of [1, 4, 8, 16, 20, 20].entries()) {
            await nextRound(rounds);
            expect(askedFor()).toHaveLength(index + 2);
        }

        api.listStorageCopies.mockImplementation(answer);
        await nextRound(20);
        expect(stateOf("acme")?.status).toBe("copying");
        const asked = askedFor().length;
        await nextRound(2);
        expect(askedFor()).toHaveLength(asked + 2);
    });

    it("asks again only for the part that failed", async () => {
        const entries = Array.from({ length: 150 }, (_, index) => tenantEntry(`tenant-${index}`));
        const { api, open, nextRound, askedFor } = await setup(entries);
        api.listStorageCopies.mockReturnValueOnce(apiError("X", "Down."));

        await open();
        await nextRound(2);

        expect(askedFor().map(ids => ids.length)).toEqual([100, 50, 100]);
        expect(askedFor()[2]).toEqual(askedFor()[0]);
    });

    it("stops asking when the user may not move tenants", async () => {
        const { api, cache, open, nextRound, askedFor } = await setup([tenantEntry("acme")]);
        api.listStorageCopies.mockReturnValue(
            apiError("Security/Identity/NotAuthorized", "Not authorized!")
        );

        await open();
        cache.addItems([tenantEntry("beta")]);
        await nextRound(40);

        expect(askedFor()).toHaveLength(1);
    });

    it("stops asking when the list closes, and starts over when it opens again", async () => {
        const { api, list, open, nextRound, askedFor } = await setup([tenantEntry("acme")]);
        api.copies = [copyOf("acme")];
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

    it("starts the copy, shows it in the list and follows it", async () => {
        const { api, change, list, tenant, open, nextRound, stateOf } = await setup([
            tenantEntry("acme")
        ]);
        await open();
        const started = copyOf("acme");
        api.copyTenantToStorage.mockReturnValue({ data: started, error: null });

        change.open(tenant("acme"));
        await change.submit();

        expect(api.copyTenantToStorage).toHaveBeenCalledWith({ tenantId: "acme", storage: "eu" });
        expect(change.vm.open).toBe(false);
        expect(stateOf("acme")?.status).toBe("copying");
        expect(list.isBeingCopied(tenant("acme"))).toBe(true);

        api.copies = [{ ...started, status: "copied" }];
        await nextRound();
        expect(stateOf("acme")?.status).toBe("copied");
    });

    it("keeps showing a copy that just started when the API's list is still behind", async () => {
        const { api, change, tenant, open, nextRound, stateOf } = await setup([
            tenantEntry("acme")
        ]);
        api.copies = [copyOf("acme", { id: "first", status: "failed" })];
        await open();
        api.copyTenantToStorage.mockReturnValue({
            data: copyOf("acme", { id: "second", startedOn: "2026-12-28T11:00:00.000Z" }),
            error: null
        });
        change.open(tenant("acme"));
        await change.submit();

        await nextRound();
        expect(stateOf("acme")?.status).toBe("copying");
        api.copies = [];
        await nextRound();
        expect(stateOf("acme")?.status).toBe("copying");
    });

    it("stays open with the reason when the copy can't start, and shows the copy someone else started", async () => {
        const { api, change, tenant, open, stateOf } = await setup([tenantEntry("acme")]);
        await open();
        api.copies = [copyOf("acme")];
        api.copyTenantToStorage.mockReturnValue(
            apiError("TenantManager/StorageCopy/Running", "It is being copied already!")
        );

        change.open(tenant("acme"));
        await change.submit();

        expect(change.vm).toMatchObject({
            open: true,
            error: "It is being copied already!",
            submitting: false
        });
        expect(stateOf("acme")?.status).toBe("copying");
    });

    it("says why the last copy failed, and picks the same storage again", async () => {
        const { api, change, tenant, open } = await setup([
            tenantEntry("acme", { extensions: { storage: "old" } })
        ]);
        api.copies = [
            copyOf("acme", { status: "failed", error: { code: "X", message: "Slug is taken." } })
        ];
        await open();

        change.open(tenant("acme"));

        expect(change.vm).toMatchObject({ lastFailure: "Slug is taken.", selected: "eu" });
    });
});

describe("Tenant Manager — switching a tenant to its copy", () => {
    const copied = copyOf("acme", {
        status: "copied",
        report: {
            missingModels: ["oldModel", "olderModel"],
            unrecognised: { count: 3, examples: ["T#acme#X", "T#acme#Y"] }
        }
    });

    it("says when the copy was made, and which records aren't in it", async () => {
        const { api, switching, tenant, open } = await setup([tenantEntry("acme")]);
        api.copies = [copied];
        await open();

        switching.open(tenant("acme"));

        expect(switching.vm).toMatchObject({
            open: true,
            title: 'Switch "ACME" to Europe?',
            source: "Default (Main)",
            target: "Europe",
            unrecognised: {
                summary: "3 records aren't in the copy",
                examples: ["T#acme#X", "T#acme#Y"],
                more: "and 1 more"
            },
            missingModels: "oldModel, olderModel"
        });
        expect(switching.vm.copiedOn).toContain("2026");
    });

    it("shows the new storage in the list, and no longer waits for a switch", async () => {
        const { api, cache, switching, tenant, open, stateOf } = await setup([
            tenantEntry("acme"),
            tenantEntry("beta")
        ]);
        api.copies = [copied];
        await open();
        api.switchTenantStorage.mockReturnValue({
            data: { ...copied, status: "switched" },
            error: null
        });

        switching.open(tenant("acme"));
        await switching.submit();

        expect(api.switchTenantStorage).toHaveBeenCalledWith({
            tenantId: "acme",
            copyId: "acme-copy"
        });
        expect(switching.vm.open).toBe(false);
        expect(stateOf("acme")).toBeNull();
        const storagesShown = cache.getItems().map(item => item.values.extensions.storage);
        expect(storagesShown).toEqual(["eu", "main"]);
    });

    it("stays open after a failure, so the switch can be pressed again", async () => {
        const { api, switching, tenant, storageOf, open, stateOf } = await setup([
            tenantEntry("acme")
        ]);
        api.copies = [copied];
        await open();
        api.switchTenantStorage.mockReturnValueOnce(
            apiError("TenantManager/Tenant/NotSwitched", "Switch it again to finish.")
        );

        switching.open(tenant("acme"));
        await switching.submit();

        expect(switching.vm).toMatchObject({ open: true, error: "Switch it again to finish." });
        expect(storageOf("acme")).toBe("main");
        expect(stateOf("acme")?.canSwitch).toBe(true);

        api.switchTenantStorage.mockReturnValue({
            data: { ...copied, status: "switched" },
            error: null
        });
        await switching.submit();
        expect(switching.vm.open).toBe(false);
        expect(storageOf("acme")).toBe("eu");
    });

    it("shows the new storage when the tenant was switched, but the answer got lost", async () => {
        const { api, switching, tenant, storageOf, open, stateOf } = await setup([
            tenantEntry("acme")
        ]);
        api.copies = [copied];
        await open();
        api.copies = [{ ...copied, status: "switched" }];
        api.switchTenantStorage.mockReturnValue(apiError("X", "Connection lost."));

        switching.open(tenant("acme"));
        await switching.submit();

        expect(stateOf("acme")).toBeNull();
        expect(storageOf("acme")).toBe("eu");
    });

    it("doesn't open for a copy that isn't verified", async () => {
        const { api, switching, tenant, open } = await setup([tenantEntry("acme")]);
        api.copies = [copyOf("acme")];
        await open();

        switching.open(tenant("acme"));

        expect(switching.vm.open).toBe(false);
    });
});
