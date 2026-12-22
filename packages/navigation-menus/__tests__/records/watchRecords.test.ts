import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { WatchRecordRepository } from "~/api/features/WatchRecords/abstractions.js";

const setup = async () => {
    const { container } = await useHandler().handle();
    const listEntries = vi.spyOn(container.resolve(ListEntriesRepository), "execute");
    return { records: container.resolve(WatchRecordRepository), listEntries };
};

describe("WatchRecordRepository", () => {
    it("adds and removes groups by id, without a list query", async () => {
        const { records, listEntries } = await setup();

        await records.addGroup("group-a", ["wbPage:1", "wbPages:any"]);
        await records.addGroup("group-b", ["wbPages:any"]);
        const added = await records.listGroupKeys(["wbPage:1", "wbPages:any", "none"]);
        expect(added.value!.sort()).toEqual(["group-a", "group-b"]);

        await records.removeGroup("group-a", ["wbPages:any"]);
        const removed = await records.listGroupKeys(["wbPages:any"]);
        expect(removed.value).toEqual(["group-b"]);

        const none = await records.listGroupKeys([]);
        expect(none.value).toEqual([]);
        expect(listEntries).not.toHaveBeenCalled();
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
