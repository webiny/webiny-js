/**
 * @vitest-environment jsdom
 */
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { CurrentTenantRepository } from "~/admin/CurrentTenant/abstractions.js";
import { CurrentTenantFeature } from "~/admin/CurrentTenant/feature.js";
import { DataSyncFeature } from "~/admin/DataSync/feature.js";
import { LiveUpdates } from "~/admin/LiveUpdates/abstractions.js";
import { LiveUpdatesFeature } from "~/admin/LiveUpdates/feature.js";
import { DATA_SYNC_CHANGED_ACTION } from "~/shared/liveUpdateActions.js";
import type { DataSyncRecord } from "~/shared/DataSyncRecord.js";

const ASK_EVERY_MS = 30_000;
const RUNNING =
    "Data sync in progress. You can add new content, but please wait before changing existing content.";
const FINISHED = "Data sync finished. Reload to see the latest content.";

const sync = (status: DataSyncRecord["status"], id = "move-1"): DataSyncRecord => ({ id, status });

const DOWN = { code: "Some/Error", message: "Down." };

interface Later {
    /* What the API answers once the page is loaded, when it's no longer the same. */
    answer?: DataSyncRecord | null;
    error?: typeof DOWN | null;
    isDataSyncPossible?: boolean;
}

/* The sync couldn't be read when the page was loaded. */
const UNKNOWN = "unknown";

/* A page that was loaded when the sync was `atPageLoad`. */
const setup = async (atPageLoad: DataSyncRecord | null | typeof UNKNOWN, later: Later = {}) => {
    const loaded =
        atPageLoad === UNKNOWN ? { data: null, error: DOWN } : { data: atPageLoad, error: null };
    const { answer = loaded.data, error = null, isDataSyncPossible = true } = later;
    const api = { answer, error, requests: 0 };
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async ({ query }: { query: string }) => {
            if (query.includes("getCurrentTenant")) {
                const data = { id: "acme", values: { name: "Acme" } };
                return {
                    tenantManager: {
                        isDataSyncPossible,
                        getDataSync: loaded,
                        getCurrentTenant: { data, error: null }
                    }
                };
            }
            api.requests++;
            const { answer, error } = api;
            return { tenantManager: { getDataSync: { data: error ? null : answer, error } } };
        }
    } as unknown as MainGraphQLClient.Interface);
    LiveUpdatesFeature.register(container);
    CurrentTenantFeature.register(container);
    DataSyncFeature.register(container);
    await container.resolve(CurrentTenantRepository).loadTenant();

    const { presenter } = DataSyncFeature.resolve(container);
    const settle = () => vi.advanceTimersByTimeAsync(0);
    presenter.init();
    await settle();
    return {
        api,
        /* The websocket, which doesn't work until a test connects it. */
        live: container.resolve(LiveUpdates),
        presenter,
        banner: () => presenter.vm.banner,
        settle,
        /* What the API answers from now on, once the page has asked again. */
        next: async (answer: DataSyncRecord | null) => {
            api.answer = answer;
            await vi.advanceTimersByTimeAsync(ASK_EVERY_MS);
            return presenter.vm.banner;
        }
    };
};

const setHidden = (hidden: boolean) => {
    vi.spyOn(document, "hidden", "get").mockReturnValue(hidden);
};

describe("Tenant manager: the data sync bar", () => {
    let dispose: (() => void) | undefined;
    const open = async (...params: Parameters<typeof setup>) => {
        const page = await setup(...params);
        dispose = () => page.presenter.dispose();
        return page;
    };

    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        dispose?.();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it("goes through the whole sync on a page that was open before it", async () => {
        const { banner, next } = await open(null);
        expect(banner()).toBeNull();

        expect(await next(sync("running"))).toMatchObject({
            variant: "warning",
            message: RUNNING,
            dismissible: false,
            canReload: false
        });
        const finished = await next(sync("finished"));
        expect(finished).toMatchObject({ message: FINISHED, dismissible: true, canReload: true });
        // It stays the same one, so that closing it is for good.
        expect((await next(sync("finished")))!.id).toBe(finished!.id);
    });

    it("shows on a page that was opened during the sync, and says when it's over", async () => {
        const { banner, next } = await open(sync("running"));
        expect(banner()!.message).toBe(RUNNING);
        expect((await next(sync("finished")))!.message).toBe(FINISHED);
    });

    it("says nothing on a page that was opened after it, but shows the next one", async () => {
        const { banner, next } = await open(sync("finished"));
        expect(banner()).toBeNull();
        expect(await next(sync("finished"))).toBeNull();

        expect(await next(null)).toBeNull();
        expect((await next(sync("running", "move-2")))!.message).toBe(RUNNING);
        expect((await next(sync("finished", "move-2")))!.message).toBe(FINISHED);
    });

    it("tells a page to reload when the sync finished before its first request", async () => {
        const { banner, next } = await open(sync("running"), { answer: sync("finished") });
        expect(banner()!.message).toBe(RUNNING);
        expect((await next(sync("finished")))!.message).toBe(FINISHED);
    });

    it("tells a page to reload when the sync finished while its first requests failed", async () => {
        const { api, banner, next } = await open(sync("running"), { error: DOWN });
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS);
        expect(api.requests).toBe(1);
        expect(banner()!.message).toBe(RUNNING);

        api.error = null;
        // After a failure it waits twice as long.
        await next(sync("finished"));
        expect((await next(sync("finished")))!.message).toBe(FINISHED);
    });

    it("tells a page to reload when it isn't known whether the sync finished before it", async () => {
        const { api, banner } = await open(UNKNOWN, { answer: sync("finished") });
        // At once, instead of after 30 seconds.
        expect(api.requests).toBe(1);
        expect(banner()!.message).toBe(FINISHED);
    });

    it("tells a page that missed the whole sync to reload", async () => {
        const { next } = await open(null);
        expect((await next(sync("finished")))!.message).toBe(FINISHED);
    });

    it("tells a page to reload when another move has started meanwhile", async () => {
        const { next } = await open(sync("running"));
        const finished = await next(null);
        expect(finished!.message).toBe(FINISHED);
        expect((await next(null))!.id).toBe(finished!.id);
    });

    it("says that changes are missing when it failed, until it works again", async () => {
        const { next } = await open(sync("running"));

        const failed = await next(sync("failed"));

        expect(failed).toMatchObject({ variant: "error", dismissible: false, canReload: false });
        expect(failed!.message).toContain("Some recent changes are missing");
        expect(failed!.message).toContain("contact your administrator");
        expect((await next(sync("running")))!.message).toBe(RUNNING);
        expect((await next(sync("finished")))!.message).toBe(FINISHED);
    });

    it("asks every 30 seconds, and when the window gets focus", async () => {
        const { api, settle, presenter } = await open(null);

        // The page has just read it along with the tenant.
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS - 1);
        expect(api.requests).toBe(0);
        await vi.advanceTimersByTimeAsync(1);
        expect(api.requests).toBe(1);

        window.dispatchEvent(new Event("focus"));
        await settle();
        expect(api.requests).toBe(2);

        presenter.dispose();
        window.dispatchEvent(new Event("focus"));
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS * 3);
        expect(api.requests).toBe(2);
    });

    it("doesn't ask on a hidden page, and still knows what it missed", async () => {
        setHidden(true);
        const { api, banner, settle } = await open(sync("running"));

        api.answer = sync("finished");
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS * 5);
        expect(api.requests).toBe(0);

        setHidden(false);
        document.dispatchEvent(new Event("visibilitychange"));
        await settle();
        expect(api.requests).toBe(1);
        expect(banner()!.message).toBe(FINISHED);
    });

    it("doesn't ask while the browser is offline", async () => {
        const { api } = await open(null);
        vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS * 3);
        expect(api.requests).toBe(0);
    });

    it("keeps the bar while the API fails, and stops asking when it's refused", async () => {
        const { api, banner } = await open(sync("running"));
        api.error = DOWN;
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS * 4);
        expect(banner()!.message).toBe(RUNNING);
        // Less often than every 30 seconds.
        expect(api.requests).toBe(2);

        api.error = { code: "Security/Identity/NotAuthorized", message: "No." };
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS * 4);
        // The one that was refused.
        expect(api.requests).toBe(3);
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS * 20);
        expect(api.requests).toBe(3);
    });

    it("follows the sync at once when the API tells the page, and asks rarely by itself", async () => {
        const { api, live, banner, settle } = await open(null);
        live.setConnected(true);
        await settle();
        // What was sent before it was connected is lost.
        expect(api.requests).toBe(1);

        for (const [status, message] of [
            ["running", RUNNING],
            ["finished", FINISHED]
        ] as const) {
            api.answer = sync(status);
            live.receive(DATA_SYNC_CHANGED_ACTION);
            await settle();
            expect(banner()!.message).toBe(message);
        }
        expect(api.requests).toBe(3);

        // Once more, in case the API's answer was a moment behind its message.
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS);
        expect(api.requests).toBe(4);
        await vi.advanceTimersByTimeAsync(5 * 60_000 - 1);
        expect(api.requests).toBe(4);
        await vi.advanceTimersByTimeAsync(1);
        expect(api.requests).toBe(5);
    });

    it("asks every 30 seconds again while disconnected, and at once after a reconnect", async () => {
        const { api, live, banner, settle } = await open(null);
        live.setConnected(true);
        await settle();
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS * 3);
        expect(api.requests).toBe(1);

        live.setConnected(false);
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS * 2);
        expect(api.requests).toBe(3);

        api.answer = sync("running");
        live.setConnected(true);
        await settle();
        expect(api.requests).toBe(4);
        expect(banner()!.message).toBe(RUNNING);
    });

    it("reads what it was told while hidden when it's shown again, and ignores other messages", async () => {
        const { api, live, banner, settle } = await open(null);
        live.setConnected(true);
        await settle();
        live.receive("record.changed");
        await settle();
        expect(api.requests).toBe(1);

        setHidden(true);
        api.answer = sync("running");
        live.receive(DATA_SYNC_CHANGED_ACTION);
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS * 2);
        expect(api.requests).toBe(1);

        setHidden(false);
        document.dispatchEvent(new Event("visibilitychange"));
        window.dispatchEvent(new Event("focus"));
        await settle();
        // Once, though the browser says it twice.
        expect(api.requests).toBe(2);
        expect(banner()!.message).toBe(RUNNING);
    });

    it("hears nothing any more once it's gone", async () => {
        const { api, live, presenter, settle } = await open(null);
        presenter.dispose();
        live.setConnected(true);
        live.receive(DATA_SYNC_CHANGED_ACTION);
        await settle();
        expect(api.requests).toBe(0);
    });

    it("never asks in a project where no tenant can be moved", async () => {
        const { api, banner } = await open(null, { isDataSyncPossible: false });
        window.dispatchEvent(new Event("focus"));
        await vi.advanceTimersByTimeAsync(ASK_EVERY_MS * 3);
        expect(api.requests).toBe(0);
        expect(banner()).toBeNull();
    });
});
