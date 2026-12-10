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
 * Failures the conformance suite cannot provoke against a running CMS: a model that will not
 * resolve, and a read that fails for a reason other than the record being gone. Both must come
 * back as failures, never as an ordinary answer.
 */

const failure = (code: string, message: string) => Object.assign(new Error(message), { code });

interface SubjectOptions {
    getModel?: () => Promise<unknown>;
    getEntryById?: () => Promise<unknown>;
}

const subject = (options: SubjectOptions = {}) => {
    const container = new Container();
    const update = vi.fn(async () => Result.ok({}));

    container.registerInstance(GetModelUseCase, {
        execute: options.getModel ?? (async () => Result.ok({ modelId: "activity", fields: [] }))
    } as never);
    container.registerInstance(GetEntryByIdUseCase, {
        execute: options.getEntryById ?? vi.fn()
    } as never);
    container.registerInstance(CmsWhereMapper, { map: () => ({}) } as never);
    container.registerInstance(CreateEntryUseCase, { execute: vi.fn() } as never);
    container.registerInstance(DeleteEntryUseCase, { execute: vi.fn() } as never);
    container.registerInstance(UpdateEntryUseCase, { execute: update } as never);
    container.registerInstance(ListLatestEntriesUseCase, { execute: vi.fn() } as never);
    container.register(PrivateModelActivityRecordsRepository);

    return { repository: container.resolve(ActivityRecordsRepository), update };
};

describe("private model repository failures", () => {
    it("fails rather than throws when the model cannot be resolved", async () => {
        const { repository } = subject({
            getModel: async () => Result.fail(failure("Cms/Model/NotFound", "no model"))
        });

        const written = await repository.settleSummary({ recordId: "rec-1", summary: "x" });
        const read = await repository.list({ target: { type: "cms-entry", id: "abc" } });

        expect(written.isFail() && written.error.code).toBe("ActivityLog/Record/PersistenceError");
        expect(read.isFail() && read.error.code).toBe("ActivityLog/Record/ReadError");
    });

    it("reports a missing record as not extended", async () => {
        const { repository, update } = subject({
            getEntryById: async () => Result.fail(failure("Cms/Entry/NotFound", "gone"))
        });

        const result = await repository.extendSummaryValues({ recordId: "rec-1", values: [] });

        expect(result.isOk() && result.value).toEqual({ extended: false });
        expect(update).not.toHaveBeenCalled();
    });

    it("fails on any other read error instead of reporting the record as settled", async () => {
        // A throttle is not an answer: the save could still join its run on retry.
        const { repository, update } = subject({
            getEntryById: async () => Result.fail(failure("Cms/Entry/Persistence", "throttled"))
        });

        const result = await repository.extendSummaryValues({ recordId: "rec-1", values: [] });

        expect(result.isFail() && result.error.code).toBe("ActivityLog/Record/PersistenceError");
        expect(update).not.toHaveBeenCalled();
    });
});
