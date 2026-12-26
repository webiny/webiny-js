import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { DeleteActivityRecordsRepository } from "~/api/features/activityRecords/DeleteActivityRecords/index.js";
import { DeleteActivityRecordsRepository as DeleteActivityRecordsRepositoryImpl } from "~/api/features/activityRecords/DeleteActivityRecords/DeleteActivityRecordsRepository.js";

/*
 * How many reads one private-model delete of targets' records costs. On the DynamoDB-only
 * backend every list is a whole-model read, so a read that only confirms emptied targets are empty
 * is pure cost, and so is a read per target when one read could serve them all. One store's cost,
 * not the contract, so not in the conformance suite.
 */

const PAGE_SIZE = 200;
const MAX_PASSES = 5;

const entry = (sequence: number) => ({
    id: `rec-${sequence}`,
    values: {
        sequence: String(sequence).padStart(8, "0"),
        targetType: "cms-entry",
        targetId: "abc",
        revision: "abc#0001",
        timestamp: "2026-09-10T10:00:00.000Z",
        actorId: "u-1",
        actorType: "admin",
        actorDisplayName: "Ada",
        action: "entry.update",
        source: "admin",
        correlationId: "c1",
        changeset: [],
        truncated: false,
        summaryValues: null,
        summaryValuesWrittenOn: null
    }
});

/** A fake model holding `total` records for one target; deletes remove them. */
const subject = (total: number) => {
    const container = new Container();
    const remaining = new Set(Array.from({ length: total }, (_, i) => `rec-${i}`));

    const list = vi.fn(async (_model: unknown, params: { limit?: number; where?: unknown }) => {
        const ids = [...remaining];
        const page = ids.slice(0, params.limit ?? PAGE_SIZE);

        return Result.ok({
            entries: page.map(id => entry(Number.parseInt(id.slice(4), 10))),
            meta: { totalCount: ids.length, cursor: null, hasMoreItems: ids.length > page.length }
        });
    });

    const remove = vi.fn(async (_model: unknown, id: string) => {
        remaining.delete(id);
        return Result.ok();
    });

    container.registerInstance(GetModelUseCase, {
        execute: async () => Result.ok({ modelId: "activity", fields: [] })
    } as never);
    container.registerInstance(ListLatestEntriesUseCase, { execute: list } as never);
    container.registerInstance(CmsWhereMapper, {
        map: ({ input }: { input: object }) => ({ values: input })
    } as never);
    container.registerInstance(DeleteEntryUseCase, { execute: remove } as never);
    container.register(DeleteActivityRecordsRepositoryImpl);

    const deleteAll = async (ids: string[] = ["abc"]) => {
        const repository = container.resolve(DeleteActivityRecordsRepository);
        const result = await repository.execute({ type: "cms-entry", ids });

        if (result.isFail()) {
            throw result.error;
        }

        return result.value;
    };

    return { deleteAll, list, remaining };
};

describe("reads spent deleting targets' records", () => {
    it("finishes a target that fits in one page with a single read", async () => {
        const { deleteAll, list, remaining } = subject(5);

        expect(await deleteAll()).toEqual({ finished: true, deleted: 5 });
        expect(list).toHaveBeenCalledTimes(1);
        expect(remaining.size).toBe(0);
    });

    it("finds the records of several targets with one read", async () => {
        const { deleteAll, list } = subject(5);

        expect(await deleteAll(["abc", "def", "ghi"])).toEqual({ finished: true, deleted: 5 });
        expect(list).toHaveBeenCalledTimes(1);
        expect(list.mock.calls[0]![1].where).toEqual({
            values: { targetType: "cms-entry", targetId_in: ["abc", "def", "ghi"] }
        });
    });

    it("reads nothing when given no targets", async () => {
        const { deleteAll, list } = subject(5);

        expect(await deleteAll([])).toEqual({ finished: true, deleted: 0 });
        expect(list).not.toHaveBeenCalled();
    });

    it("reads once per page, with no read to confirm the target is empty", async () => {
        const { deleteAll, list } = subject(PAGE_SIZE * 2 + 1);

        expect(await deleteAll()).toEqual({ finished: true, deleted: PAGE_SIZE * 2 + 1 });
        expect(list).toHaveBeenCalledTimes(3);
    });

    it("still stops at its pass budget and reports the rest as remaining", async () => {
        const { deleteAll, list, remaining } = subject(PAGE_SIZE * MAX_PASSES + 1);

        expect(await deleteAll()).toEqual({ finished: false, deleted: PAGE_SIZE * MAX_PASSES });
        expect(list).toHaveBeenCalledTimes(MAX_PASSES);
        expect(remaining.size).toBe(1);
    });
});
