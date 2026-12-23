import { describe } from "vitest";
import { beforeEach } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { Result } from "@webiny/feature/api";
import { GetLatestEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { WatchRecordRepository } from "~/api/features/WatchRecords/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { GroupWatches } from "~/api/features/GroupWatches/abstractions.js";

const setup = async () => {
    const { container } = await useHandler().handle();
    return { container, records: container.resolve(WatchRecordRepository) };
};

describe("WatchRecordRepository", () => {
    it("adds and removes groups by id", async () => {
        const { container, records } = await setup();
        const getByIds = vi.spyOn(container.resolve(GetLatestEntriesByIdsRepository), "execute");

        await records.addGroup("group-a", ["wbPage:1", "wbPages:any"]);
        expect(getByIds).toHaveBeenCalledTimes(1);
        await records.addGroup("group-b", ["wbPages:any"]);
        const added = await records.listGroupKeys(["wbPage:1", "wbPages:any", "none"]);
        expect(added.value!.sort()).toEqual(["group-a", "group-b"]);

        await records.removeGroup("group-a", ["wbPages:any"]);
        const removed = await records.listGroupKeys(["wbPages:any"]);
        expect(removed.value).toEqual(["group-b"]);

        const none = await records.listGroupKeys([]);
        expect(none.value).toEqual([]);
    });

    it("keeps a group's watched ids apart from a watch id of the same text", async () => {
        const { records } = await setup();

        await records.saveWatchedIds("same", ["wbPage:1"]);

        const groupKeys = await records.listGroupKeys(["same"]);
        expect(groupKeys.value).toEqual([]);
        const watched = await records.getWatchedIds("same");
        expect(watched.value).toEqual(["wbPage:1"]);
    });
});

interface WatchRecordHooks {
    /** Runs once right after the next `listNaming`. */
    afterListNaming: (() => Promise<void>) | null;
    /** The next `removeGroup` writes nothing. */
    loseRemoval: boolean;
}

const hooks: WatchRecordHooks = { afterListNaming: null, loseRemoval: false };

class HookedWatchRecordRepositoryImpl implements WatchRecordRepository.Interface {
    constructor(private readonly decoratee: WatchRecordRepository.Interface) {}

    listGroupKeys(watchIds: string[]) {
        return this.decoratee.listGroupKeys(watchIds);
    }

    async listNaming(groupKey: string, watchIds: string[]) {
        const result = await this.decoratee.listNaming(groupKey, watchIds);
        const hook = hooks.afterListNaming;
        if (hook) {
            hooks.afterListNaming = null;
            await hook();
        }
        return result;
    }

    getWatchedIds(groupKey: string) {
        return this.decoratee.getWatchedIds(groupKey);
    }

    saveWatchedIds(groupKey: string, watchIds: string[]) {
        return this.decoratee.saveWatchedIds(groupKey, watchIds);
    }

    addGroup(groupKey: string, watchIds: string[]) {
        return this.decoratee.addGroup(groupKey, watchIds);
    }

    async removeGroup(groupKey: string, watchIds: string[]) {
        if (hooks.loseRemoval) {
            hooks.loseRemoval = false;
            return Result.ok();
        }
        return this.decoratee.removeGroup(groupKey, watchIds);
    }
}

const HookedWatchRecordRepository = WatchRecordRepository.createDecorator({
    decorator: HookedWatchRecordRepositoryImpl,
    dependencies: []
});

/** `group-1` and `group-2`, each owned by the token of its number. */
const setupGroups = async () => {
    const { container } = await useHandler({
        register: c => {
            c.registerDecorator(HookedWatchRecordRepository);
        }
    }).handle();
    const owners = container.resolve(GroupOwnerRepository);
    await owners.update("group-1", { ownerToken: "token-1" });
    await owners.update("group-2", { ownerToken: "token-2" });
    return {
        watches: container.resolve(GroupWatches),
        records: container.resolve(WatchRecordRepository)
    };
};

const first = { groupKey: "group-1", ownerToken: "token-1" };
const second = { groupKey: "group-2", ownerToken: "token-2" };

describe("GroupWatches", () => {
    beforeEach(() => {
        hooks.afterListNaming = null;
        hooks.loseRemoval = false;
    });

    it("stops watching ids that left the set and keeps other groups on them", async () => {
        const { watches, records } = await setupGroups();
        await watches.add({ ...first, watchIds: ["a", "b"] });
        await watches.add({ ...second, watchIds: ["a"] });

        const settled = await watches.settle({ ...first, watchIds: ["b"], remove: true });

        expect(settled.value).toBe("done");
        const groupKeys = await records.listGroupKeys(["a"]);
        expect(groupKeys.value).toEqual(["group-2"]);
        const watched = await records.getWatchedIds("group-1");
        expect(watched.value).toEqual(["b"]);
    });

    it("repairs a lost add and removes nothing without remove", async () => {
        const { watches, records } = await setupGroups();
        await watches.add({ ...first, watchIds: ["a", "b"] });
        await records.removeGroup("group-1", ["b"]);

        await watches.settle({ ...first, watchIds: ["b"], remove: false });

        const naming = await records.listNaming("group-1", ["a", "b"]);
        expect(naming.value!.sort()).toEqual(["a", "b"]);
        const watched = await records.getWatchedIds("group-1");
        expect(watched.value).toEqual(["a", "b"]);
    });

    it("remembers an id whose removal was lost", async () => {
        const { watches, records } = await setupGroups();
        await watches.add({ ...first, watchIds: ["a", "b"] });
        hooks.loseRemoval = true;

        await watches.settle({ ...first, watchIds: ["b"], remove: true });

        const kept = await records.getWatchedIds("group-1");
        expect(kept.value).toEqual(["a", "b"]);

        await watches.settle({ ...first, watchIds: ["b"], remove: true });

        const watched = await records.getWatchedIds("group-1");
        expect(watched.value).toEqual(["b"]);
        const groupKeys = await records.listGroupKeys(["a"]);
        expect(groupKeys.value).toEqual([]);
    });

    it("keeps a group another task added after the batch read", async () => {
        const { watches, records } = await setupGroups();
        await watches.add({ ...second, watchIds: ["a"] });
        // Its writes leave the read cache of the container under test alone.
        const other = await useHandler().handle();
        const otherRecords = other.container.resolve(WatchRecordRepository);
        hooks.afterListNaming = async () => {
            const watched = await otherRecords.getWatchedIds("group-1");
            expect(watched.value).toEqual(["a"]);
            await otherRecords.addGroup("group-3", ["a"]);
        };

        await watches.add({ ...first, watchIds: ["a"] });

        const groupKeys = await records.listGroupKeys(["a"]);
        expect(groupKeys.value!.sort()).toEqual(["group-1", "group-2", "group-3"]);
    });

    it("writes nothing with a wrong owner token", async () => {
        const { watches, records } = await setupGroups();
        await watches.add({ ...first, watchIds: ["a"] });
        const stale = { groupKey: "group-1", ownerToken: "token-2" };

        const added = await watches.add({ ...stale, watchIds: ["b"] });
        const settled = await watches.settle({ ...stale, watchIds: [], remove: true });

        expect(added.value).toBe("released");
        expect(settled.value).toBe("released");
        const watched = await records.getWatchedIds("group-1");
        expect(watched.value).toEqual(["a"]);
        const groupKeys = await records.listGroupKeys(["a", "b"]);
        expect(groupKeys.value).toEqual(["group-1"]);
    });
});
