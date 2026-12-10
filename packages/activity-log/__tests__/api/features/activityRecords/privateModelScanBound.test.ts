import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { ActivityRecordsRepository } from "~/api/features/activityRecords/abstractions.js";
import { PrivateModelActivityRecordsRepository } from "~/api/features/activityRecords/PrivateModelActivityRecordsRepository.js";

/*
 * The scan bound on `findStaleValues`, which the conformance suite cannot reach: crossing it takes
 * four passes of five hundred records. So the reads are stubbed and the repository is driven past
 * its own bound directly. Not in the conformance suite, because this is one store's bound, not the
 * contract; a replacement would have its own.
 *
 * What is protected is reachability. A search that always restarted would only ever see the
 * records inside one call's reach, because settled records never leave it.
 */

const PAGE_SIZE = 500;
const MAX_PASSES = 4;
const REACH = PAGE_SIZE * MAX_PASSES;

const entry = (sequence: number, stale: boolean) => ({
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
        summaryValues: stale ? [{ path: "body", label: "Body", before: "a", after: "b" }] : null,
        summaryValuesWrittenOn: stale ? "2020-01-01T00:00:00.000Z" : null
    }
});

interface SubjectOptions {
    /** How many records the fake model holds. `Infinity` for a model that never ends. */
    total?: number;
    /** Which of them carry values old enough to sweep. */
    isStale?: (sequence: number) => boolean;
}

/*
 * A fake model that honours `sequence_gt` and the page size, so the repository's own paging is
 * under test rather than a stub that returns whatever was asked for.
 */
const subject = (options: SubjectOptions = {}) => {
    const container = new Container();
    const total = options.total ?? Infinity;
    const isStale = options.isStale ?? (() => false);

    const execute = vi.fn(async (_model: unknown, params: { where?: any; limit?: number }) => {
        const after = params.where?.values?.sequence_gt;
        const from = after === undefined ? 0 : Number.parseInt(after, 10) + 1;
        const size = Math.min(params.limit ?? PAGE_SIZE, Math.max(0, total - from));
        const entries = Array.from({ length: size }, (_, i) => entry(from + i, isStale(from + i)));

        return Result.ok({
            entries,
            meta: { totalCount: 0, cursor: null, hasMoreItems: false }
        });
    });

    container.registerInstance(GetModelUseCase, {
        execute: async () => Result.ok({ modelId: "activity", fields: [] })
    } as never);
    container.registerInstance(ListLatestEntriesUseCase, { execute } as never);
    container.registerInstance(CmsWhereMapper, {
        map: ({ input }: { input: object }) => ({ values: input })
    } as never);
    container.registerInstance(CreateEntryUseCase, { execute: vi.fn() } as never);
    container.registerInstance(DeleteEntryUseCase, { execute: vi.fn() } as never);
    container.registerInstance(UpdateEntryUseCase, { execute: vi.fn() } as never);
    container.registerInstance(GetEntryByIdUseCase, { execute: vi.fn() } as never);
    container.register(PrivateModelActivityRecordsRepository);

    return { repository: container.resolve(ActivityRecordsRepository), execute };
};

const find = async (
    repository: ActivityRecordsRepository.Interface,
    params: Partial<ActivityRecordsRepository.StaleValuesParams> = {}
) => {
    const result = await repository.findStaleValues({ writtenBefore: "2021-01-01", ...params });

    if (result.isFail()) {
        throw result.error;
    }

    return result.value;
};

describe("finding stale values past one call's bound", () => {
    it("hands back a cursor instead of claiming the model is clean", async () => {
        // Four full pages of records that do not qualify: the scan runs out before the data.
        const { repository, execute } = subject();

        const result = await find(repository);

        expect(result.records).toHaveLength(0);
        expect(result.cursor).not.toBeNull();
        expect(execute).toHaveBeenCalledTimes(MAX_PASSES);
    });

    it("finds a record that sits beyond one call's reach", async () => {
        // Without a resumable cursor this record is unreachable for the life of the installation.
        const beyond = REACH + 500;
        const { repository } = subject({ total: beyond + 1, isStale: s => s === beyond });

        let cursor: string | null | undefined = undefined;
        let found: string[] = [];

        // As the sweep does it: keep going while a cursor comes back.
        for (let call = 0; call < 10 && cursor !== null; call++) {
            const result = await find(repository, { after: cursor });
            found = found.concat(result.records.map(r => r.id));
            cursor = result.cursor;
        }

        expect(found).toEqual([`rec-${beyond}`]);
        expect(cursor).toBeNull();
    });

    it("reports a null cursor only when the data actually ran out", async () => {
        const { repository, execute } = subject({ total: 3 });

        const result = await find(repository);

        expect(result.cursor).toBeNull();
        expect(execute).toHaveBeenCalledTimes(1);
    });

    it("does not claim the end just because it filled the batch", async () => {
        // A full batch is the caller getting what it asked for, not the end of the data.
        const { repository } = subject({ isStale: () => true });

        const result = await find(repository, { limit: 10 });

        expect(result.records).toHaveLength(10);
        expect(result.cursor).not.toBeNull();
    });

    it("resumes mid-page rather than skipping the rest of it", async () => {
        // The batch fills partway through the first page; the next call starts right after it.
        const { repository } = subject({ isStale: () => true });

        const first = await find(repository, { limit: 10 });
        const second = await find(repository, { limit: 10, after: first.cursor });

        expect(first.records.map(r => r.id)).toEqual(
            Array.from({ length: 10 }, (_, i) => `rec-${i}`)
        );
        expect(second.records.map(r => r.id)).toEqual(
            Array.from({ length: 10 }, (_, i) => `rec-${10 + i}`)
        );
    });
});
