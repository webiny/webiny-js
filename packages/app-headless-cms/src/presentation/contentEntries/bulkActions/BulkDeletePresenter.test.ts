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
import { EntryActionCancelledError } from "~/domain/contentEntry/errors.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { BulkDeleteEntriesByIdsUseCase } from "~/features/contentEntry/bulkDeleteEntriesByIds/abstractions.js";
import { BulkDeleteEntriesByQueryUseCase } from "~/features/contentEntry/bulkDeleteEntriesByQuery/abstractions.js";
import { BulkDeletePresenter as Abstraction } from "./abstractions.js";
import { BulkDeletePresenter } from "./BulkDeletePresenter.js";

const MODEL = { modelId: "article", singularApiName: "Article" } as CmsModel;

function entry(entryId: string): CmsContentEntry {
    return {
        id: `${entryId}#0001`,
        entryId,
        meta: { title: `Title ${entryId}` }
    } as CmsContentEntry;
}

type Outcome = DomainError | EntryActionCancelledError;

function setup(outcomes: Record<string, Outcome> = {}, queryFailure?: DomainError) {
    const container = new Container();
    const byIds = {
        execute: vi.fn(async (params: { ids: string[] }) =>
            Result.ok(
                params.ids.map(id => ({
                    id,
                    result: outcomes[id] ? Result.fail(outcomes[id]) : Result.ok()
                }))
            )
        )
    };
    const byQuery = {
        execute: vi.fn(async () =>
            queryFailure ? Result.fail(queryFailure) : Result.ok({ taskId: "task-1" })
        )
    };
    container.registerInstance(CmsModelContext, { getModel: () => MODEL, setModel: vi.fn() });
    container.registerInstance(BulkDeleteEntriesByIdsUseCase, byIds as any);
    container.registerInstance(BulkDeleteEntriesByQueryUseCase, byQuery);
    container.register(BulkDeletePresenter);
    return { byIds, byQuery, presenter: container.resolve(Abstraction) };
}

describe("BulkDeletePresenter", () => {
    it("trashes the selected entries by their entry ids and reports each as a success", async () => {
        const { byIds, presenter } = setup();

        await presenter.execute([entry("e1"), entry("e2")], false);

        expect(byIds.execute).toHaveBeenCalledTimes(1);
        expect(byIds.execute).toHaveBeenCalledWith({ model: MODEL, ids: ["e1", "e2"] });
        expect(presenter.vm.results).toMatchObject([
            { status: "success", id: "e1", message: "Entry successfully moved to trash." },
            { status: "success", id: "e2", message: "Entry successfully moved to trash." }
        ]);
    });

    it("reports an entry whose trash was cancelled as a failure, next to the others", async () => {
        const { presenter } = setup({ e1: new EntryActionCancelledError() });

        await presenter.execute([entry("e1"), entry("e2"), entry("e3")], false);

        const byTitle = Object.fromEntries(
            presenter.vm.results.map(result => [result.title, result])
        );
        expect(byTitle["Title e1"].status).toBe("failure");
        expect(byTitle["Title e1"].message).toBe("The entry was not moved to trash.");
        expect(byTitle["Title e2"].status).toBe("success");
        expect(byTitle["Title e3"].status).toBe("success");
    });

    it("reports an entry whose trash failed with its entry id and error", async () => {
        const failure = new DomainError({
            code: "Cms/Entry/NotAuthorized",
            message: "No access."
        });
        const { presenter } = setup({ e1: failure });

        await presenter.execute([entry("e1"), entry("e2")], false);

        const [first, second] = presenter.vm.results;
        expect(first).toMatchObject({
            status: "failure",
            id: "e1",
            title: "Title e1",
            message: "No access.",
            error: failure
        });
        expect(second.status).toBe("success");
    });

    it("starts the background task by query when all are selected", async () => {
        const { byIds, byQuery, presenter } = setup();

        const started = await presenter.execute([entry("e1"), entry("e2")], true);

        expect(started).toBe(true);
        expect(byIds.execute).not.toHaveBeenCalled();
        expect(byQuery.execute).toHaveBeenCalledWith({
            model: MODEL,
            where: { id_in: ["e1#0001", "e2#0001"] }
        });
    });

    it("rejects with the error when the background task can't start", async () => {
        const failure = new DomainError({ message: "Task failed." });
        const { presenter } = setup({}, failure);

        const error = await presenter.execute([entry("e1")], true).catch(e => e);

        expect(error).toBe(failure);
        expect(presenter.vm.processing).toBe(false);
    });

    it("reports true after the selected entries ran", async () => {
        const { presenter } = setup();

        const started = await presenter.execute([entry("e1")], false);

        expect(started).toBe(true);
    });
});
