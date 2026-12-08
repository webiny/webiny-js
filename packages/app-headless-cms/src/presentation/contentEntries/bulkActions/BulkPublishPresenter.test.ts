/**
 * @vitest-environment jsdom
 */
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { BulkPublishEntriesByIdsUseCase } from "~/features/contentEntry/bulkPublishEntriesByIds/abstractions.js";
import { BulkPublishEntriesByQueryUseCase } from "~/features/contentEntry/bulkPublishEntriesByQuery/abstractions.js";
import { BulkUnpublishEntriesByIdsUseCase } from "~/features/contentEntry/bulkUnpublishEntriesByIds/abstractions.js";
import { BulkUnpublishEntriesByQueryUseCase } from "~/features/contentEntry/bulkUnpublishEntriesByQuery/abstractions.js";
import { BulkMoveEntriesByIdsUseCase } from "~/features/contentEntry/bulkMoveEntriesByIds/abstractions.js";
import { BulkMoveEntriesByQueryUseCase } from "~/features/contentEntry/bulkMoveEntriesByQuery/abstractions.js";
import { BulkPublishPresenter as PublishAbstraction } from "./abstractions.js";
import { BulkUnpublishPresenter as UnpublishAbstraction } from "./abstractions.js";
import { BulkMovePresenter as MoveAbstraction } from "./abstractions.js";
import { BulkPublishPresenter } from "./BulkPublishPresenter.js";
import { BulkUnpublishPresenter } from "./BulkUnpublishPresenter.js";
import { BulkMovePresenter } from "./BulkMovePresenter.js";

const MODEL = { modelId: "article", singularApiName: "Article" } as CmsModel;

function entry(entryId: string): CmsContentEntry {
    return {
        id: `${entryId}#0001`,
        entryId,
        meta: { title: `Title ${entryId}` }
    } as CmsContentEntry;
}

/** A `…ByIds` use case: one item per id, failing the ids in `failures`. */
function byIds(failures: Record<string, DomainError> = {}) {
    return {
        execute: vi.fn(async (params: { ids: string[] }) =>
            Result.ok(
                params.ids.map(id => ({
                    id,
                    result: failures[id] ? Result.fail(failures[id]) : Result.ok({ id })
                }))
            )
        )
    };
}

/** A `…ByQuery` use case that starts the task, or fails with `failure`. */
function byQuery(failure?: DomainError) {
    return {
        execute: vi.fn(async () =>
            failure ? Result.fail(failure) : Result.ok({ taskId: "task-1" })
        )
    };
}

function setup(failures: Record<string, DomainError> = {}, queryFailure?: DomainError) {
    const useCases = {
        publishByIds: byIds(failures),
        publishByQuery: byQuery(queryFailure),
        unpublishByIds: byIds(failures),
        unpublishByQuery: byQuery(queryFailure),
        moveByIds: byIds(failures),
        moveByQuery: byQuery(queryFailure)
    };
    const container = new Container();
    container.registerInstance(CmsModelContext, { getModel: () => MODEL, setModel: vi.fn() });
    container.registerInstance(BulkPublishEntriesByIdsUseCase, useCases.publishByIds as any);
    container.registerInstance(BulkPublishEntriesByQueryUseCase, useCases.publishByQuery);
    container.registerInstance(BulkUnpublishEntriesByIdsUseCase, useCases.unpublishByIds as any);
    container.registerInstance(BulkUnpublishEntriesByQueryUseCase, useCases.unpublishByQuery);
    container.registerInstance(BulkMoveEntriesByIdsUseCase, useCases.moveByIds as any);
    container.registerInstance(BulkMoveEntriesByQueryUseCase, useCases.moveByQuery);
    container.register(BulkPublishPresenter);
    container.register(BulkUnpublishPresenter);
    container.register(BulkMovePresenter);
    return {
        ...useCases,
        publish: container.resolve(PublishAbstraction),
        unpublish: container.resolve(UnpublishAbstraction),
        move: container.resolve(MoveAbstraction)
    };
}

describe("BulkPublishPresenter", () => {
    it("publishes the selected entries by their revision ids and reports a failed entry with its error", async () => {
        const failure = new DomainError({
            code: "Cms/Entry/ValidationError",
            message: "Validation failed.",
            data: { fieldId: "title" }
        });
        const { publishByIds, publishByQuery, publish } = setup({ "e1#0001": failure });

        await publish.execute([entry("e1"), entry("e2")], false);

        expect(publishByIds.execute).toHaveBeenCalledTimes(1);
        expect(publishByIds.execute).toHaveBeenCalledWith({
            model: MODEL,
            ids: ["e1#0001", "e2#0001"]
        });
        expect(publishByQuery.execute).not.toHaveBeenCalled();
        const [first, second] = publish.vm.results;
        expect(first).toMatchObject({
            status: "failure",
            id: "e1#0001",
            title: "Title e1",
            message: "Validation failed.",
            error: failure
        });
        expect(first.error?.is("Cms/Entry/ValidationError")).toBe(true);
        expect(second).toMatchObject({
            status: "success",
            id: "e2#0001",
            title: "Title e2",
            message: "Entry successfully published."
        });
        expect(publish.vm.processing).toBe(false);
    });

    it("starts the background task by query when all are selected", async () => {
        const { publishByIds, publishByQuery, publish } = setup();

        await publish.execute([entry("e1"), entry("e2")], true);

        expect(publishByIds.execute).not.toHaveBeenCalled();
        expect(publishByQuery.execute).toHaveBeenCalledWith({
            model: MODEL,
            where: { id_in: ["e1#0001", "e2#0001"] }
        });
        expect(publish.vm.results).toEqual([]);
    });

    it("rejects with the error when the background task can't start", async () => {
        const failure = new DomainError({ message: "Task failed." });
        const { publish } = setup({}, failure);

        const error = await publish.execute([entry("e1")], true).catch(e => e);

        expect(error).toBe(failure);
        expect(publish.vm.processing).toBe(false);
    });
});

describe("BulkUnpublishPresenter", () => {
    it("unpublishes the selected entries, or starts the background task when all are selected", async () => {
        const { unpublishByIds, unpublishByQuery, unpublish } = setup();

        await unpublish.execute([entry("e1")], false);
        expect(unpublishByIds.execute).toHaveBeenCalledWith({ model: MODEL, ids: ["e1#0001"] });
        expect(unpublish.vm.results).toMatchObject([
            { status: "success", id: "e1#0001", message: "Entry successfully unpublished." }
        ]);

        await unpublish.execute([entry("e1")], true);
        expect(unpublishByQuery.execute).toHaveBeenCalledWith({
            model: MODEL,
            where: { id_in: ["e1#0001"] }
        });
    });
});

describe("BulkMovePresenter", () => {
    it("moves the selected entries, or starts the background task when all are selected", async () => {
        const { moveByIds, moveByQuery, move } = setup();

        await move.execute([entry("e1")], false, "folder-1");
        expect(moveByIds.execute).toHaveBeenCalledWith({
            model: MODEL,
            ids: ["e1#0001"],
            folderId: "folder-1"
        });
        expect(move.vm.results).toMatchObject([
            { status: "success", id: "e1#0001", message: "Entry successfully moved." }
        ]);

        await move.execute([entry("e1")], true, "folder-1");
        expect(moveByQuery.execute).toHaveBeenCalledWith({
            model: MODEL,
            where: { id_in: ["e1#0001"] },
            folderId: "folder-1"
        });
    });
});
