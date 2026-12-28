import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { StorageCopy } from "~/api/domain/StorageCopy.js";
import { StorageCopyKeys } from "~/api/domain/StorageCopyKeys.js";
import { StorageCopyPlace } from "~/api/domain/StorageCopyPlace.js";
import { StorageCopiesRepository } from "~/api/features/StorageCopy/abstractions.js";
import { StorageCopiesRepository as RepositoryImpl } from "~/api/features/StorageCopy/StorageCopiesRepository.js";
import { createMemoryStore } from "./createMemoryStore.js";

const MINUTE = 60_000;
const report = { unrecognised: { count: 0, examples: [] }, missingModels: [] };

describe("Tenant manager: root's records of the copies of tenants", () => {
    let copies: StorageCopiesRepository.Interface;
    let memory: ReturnType<typeof createMemoryStore>;

    const newCopy = (tenantId = "acme") => {
        return StorageCopy.start({ tenantId, source: "default", target: "pg" });
    };
    const latest = async (tenantId = "acme") => (await copies.getLatest(tenantId)).value!;
    const start = async (previous: StorageCopy | null = null) => {
        const copy = newCopy();
        const started = await copies.start(copy, previous);
        expect(started.value).toBe(true);
        return copy;
    };
    const savePlace = (copy: StorageCopy) => {
        return copies.savePlace(copy, StorageCopyPlace.copying());
    };
    const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * MINUTE);

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        memory = createMemoryStore();
        const container = new Container();
        container.registerInstance(GlobalKeyValueStore, memory.store);
        container.register(RepositoryImpl);
        copies = container.resolve(StorageCopiesRepository);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("let one of two copies start that are started at the same moment", async () => {
        const results = await Promise.all([
            copies.start(newCopy(), null),
            copies.start(newCopy(), null)
        ]);
        expect(results.map(result => result.value).sort()).toEqual([false, true]);

        const first = await latest();
        const replaced = await Promise.all([
            copies.start(newCopy(), first),
            copies.start(newCopy(), first)
        ]);
        expect(replaced.map(result => result.value).sort()).toEqual([false, true]);

        // The ones that didn't start, and the one that was replaced, leave nothing behind.
        expect(memory.records.size).toBe(2);
    });

    it("list the asked tenants' copies with where they are, in more than one batch", async () => {
        const tenantIds = Array.from({ length: 25 }, (_, index) => `tenant-${index}`);
        const saved = tenantIds.slice(0, 15);
        for (const tenantId of tenantIds) {
            const copy = newCopy(tenantId);
            await copies.start(copy, null);
            if (saved.includes(tenantId)) {
                later(1);
                await savePlace(copy);
            }
        }
        later(10);
        for (const tenantId of saved) {
            await savePlace(await latest(tenantId));
        }
        later(15);

        await copies.start(newCopy("not-asked"), null);

        const listed = (await copies.listLatest([...tenantIds, "never-copied"])).value;

        expect(listed.map(copy => copy.tenantId)).toEqual(tenantIds);
        const running = listed.filter(copy => copy.isRunning(new Date()));
        expect(running.map(copy => copy.tenantId)).toEqual(saved);
    });

    it("read nothing for tenants that were never copied when many are asked for", async () => {
        const copy = await start();
        await savePlace(copy);
        // Every change of a turn has to keep it in the list.
        await copies.isStillRunning(copy);
        await copies.finish(copy.complete(report));
        await copies.startSwitch(await latest());
        const get = vi.spyOn(memory.store, "get");
        const list = vi.spyOn(memory.store, "list");

        const neverCopied = Array.from({ length: 99 }, (_, index) => `never-copied-${index}`);
        const listed = (await copies.listLatest([...neverCopied, "acme"])).value;

        expect(listed.map(copy => copy.id)).toEqual([copy.id]);
        expect(list).toHaveBeenCalledTimes(1);
        expect(get.mock.calls).toEqual([[StorageCopyKeys.copy(copy.id)]]);
    });

    it("list the copies of tenants whose turns are on different pages", async () => {
        const all = Array.from({ length: 1005 }, (_, index) => `tenant-${1000 + index}`);
        for (const tenantId of all) {
            await copies.start(newCopy(tenantId), null);
        }
        const asked = [...all.slice(0, 10), ...all.slice(-10)];

        const listed = (await copies.listLatest(asked)).value;

        expect(listed.map(copy => copy.tenantId)).toEqual(asked);
    });

    it("find the new copy of one of many tenants when it's replaced after the turns were listed", async () => {
        const old = await start();
        const deleted = newCopy("deleted");
        await copies.start(deleted, null);
        const replacement = newCopy();
        const { list } = memory.store;
        memory.store.list = async params => {
            const page = await list<any>(params);
            await copies.start(replacement, old);
            await copies.forgetTenant("deleted");
            return page;
        };

        const neverCopied = Array.from({ length: 20 }, (_, index) => `never-copied-${index}`);
        const listed = await copies.listLatest(["acme", "deleted", ...neverCopied]);

        expect(listed.value.map(copy => copy.id)).toEqual([replacement.id]);
    });

    it("find the new copy when the old one is replaced while it's being read", async () => {
        const old = await start();
        const { get } = memory.store;
        const replacement = newCopy();
        let isReplaced = false;
        memory.store.get = async (key, options) => {
            const found = await get<any>(key, options);
            if (!isReplaced) {
                // Between the read of the turn and the read of the copy it names.
                isReplaced = true;
                await copies.start(replacement, old);
            }
            return found;
        };

        const listed = await copies.listLatest(["acme"]);

        expect(listed.value.map(copy => copy.id)).toEqual([replacement.id]);
    });

    it("say that a copy stopped 20 minutes after it last saved its place", async () => {
        const copy = await start();
        later(19);
        await savePlace(copy);
        later(19);
        expect((await latest()).isRunning(new Date())).toBe(true);
        expect((await latest()).describe(new Date()).status).toBe("copying");

        later(2);
        const [stopped] = (await copies.listLatest(["acme"])).value;
        expect(stopped.isRunning(new Date())).toBe(false);
        expect(stopped.describe(new Date())).toMatchObject({
            status: "failed",
            error: { code: "TenantManager/StorageCopy/Stopped" }
        });

        // It wasn't gone after all, and nothing has replaced it.
        expect((await copies.isStillRunning(copy)).value).toBe(true);
        await savePlace(copy);
        expect((await latest()).describe(new Date()).status).toBe("copying");
    });

    it("keep a copy that was replaced from changing anything or being saved", async () => {
        const old = await start();
        later(21);
        const current = await start(await latest());

        expect((await copies.isStillRunning(old)).value).toBe(false);
        expect((await copies.finish(old.complete(report))).value).toBe(false);
        expect((await latest()).id).toBe(current.id);
        expect((await latest()).isWaitingForSwitch()).toBe(false);
    });

    it("keep the task of a finished copy from changing it", async () => {
        const copy = await start();
        await savePlace(copy);

        await copies.finish(copy.complete(report));

        expect((await copies.isStillRunning(copy)).value).toBe(false);
        expect((await copies.finish(copy.fail(new Error("Too late.")))).value).toBe(false);
        expect((await latest()).isWaitingForSwitch()).toBe(true);
    });

    it("don't show a long copy as failed while its outcome is being saved", async () => {
        const copy = await start();
        later(30);
        await savePlace(copy);
        later(1);
        const recordKey = StorageCopyKeys.copy(copy.id);
        const oldRecord = memory.records.get(recordKey);
        const { set } = memory.store;
        const seen: string[] = [];
        memory.store.set = async (key, value, options) => {
            if (key === recordKey) {
                // The turn has ended, and the outcome isn't saved yet.
                seen.push((await latest()).describe(new Date()).status);
            }
            return set(key, value, options);
        };

        await copies.finish(copy.complete(report));

        expect(seen).toEqual(["copying"]);
        expect((await latest()).describe(new Date()).status).toBe("copied");

        // A DynamoDB read can still get the old record a moment later.
        memory.records.set(recordKey, oldRecord);
        expect((await latest()).describe(new Date()).status).toBe("copying");
    });

    it("don't let a copy be used whose outcome couldn't be saved", async () => {
        const copy = await start();
        memory.broken.writesTo = "storageCopies:";
        expect((await copies.finish(copy.complete(report))).isFail()).toBe(true);
        memory.broken.writesTo = "";

        const unsaved = await latest();
        expect(unsaved.isWaitingForSwitch()).toBe(false);
        expect(unsaved.describe(new Date()).status).toBe("copying");
        later(21);
        const stopped = await latest();
        expect(stopped.describe(new Date()).status).toBe("failed");
        await start(stopped);
    });

    it("let either a new copy or a switch go ahead, never both", async () => {
        const copy = await start();
        await copies.finish(copy.complete(report));
        const seen = await latest();

        const results = await Promise.all([
            copies.start(newCopy(), seen),
            copies.startSwitch(seen)
        ]);
        expect(results.map(result => result.value).sort()).toEqual([false, true]);

        const other = StorageCopy.start({ tenantId: "other", source: "default", target: "pg" });
        await copies.start(other, null);
        await copies.finish(other.complete(report));
        const otherSeen = await latest("other");
        expect((await copies.startSwitch(otherSeen)).value).toBe(true);
        expect((await copies.start(newCopy("other"), otherSeen)).value).toBe(false);
    });

    it("know for five minutes that a tenant is being switched", async () => {
        const copy = await start();
        await copies.finish(copy.complete(report));
        await copies.startSwitch(await latest());

        expect((await latest()).isBeingSwitched(new Date())).toBe(true);
        expect((await latest()).isWaitingForSwitch()).toBe(true);
        later(6);
        expect((await latest()).isBeingSwitched(new Date())).toBe(false);

        await copies.startSwitch(await latest());
        await copies.saveSwitched((await latest()).markSwitched());
        const switched = await latest();
        expect(switched.isBeingSwitched(new Date())).toBe(false);
        expect(switched.isWaitingForSwitch()).toBe(false);
        await start(switched);
    });

    it("forget a deleted tenant's copies, and end a running one", async () => {
        const copy = await start();
        await copies.forgetTenant("acme");

        expect((await copies.isStillRunning(copy)).value).toBe(false);
        expect((await copies.finish(copy.complete(report))).value).toBe(false);
        expect(await latest()).toBeNull();
        expect(memory.records.size).toBe(0);
        expect((await copies.forgetTenant("never-copied")).isOk()).toBe(true);
    });
});
