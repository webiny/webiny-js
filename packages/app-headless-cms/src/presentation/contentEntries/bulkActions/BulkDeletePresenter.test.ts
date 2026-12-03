/**
 * @vitest-environment jsdom
 */
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { EntryActionCancelledError } from "~/domain/contentEntry/errors.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { DeleteEntryUseCase } from "~/features/contentEntry/deleteEntry/abstractions.js";
import { BulkActionUseCase } from "~/features/contentEntry/bulkAction/abstractions.js";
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

type Outcome = GatewayError | EntryActionCancelledError;

function setup(outcomes: Record<string, Outcome> = {}, bulkFailure?: GatewayError) {
    const container = new Container();
    const deleteEntry = {
        execute: vi.fn(async (params: { id: string }) => {
            const outcome = outcomes[params.id];
            return outcome ? Result.fail(outcome) : Result.ok();
        })
    };
    const bulkAction = {
        execute: vi.fn(async () =>
            bulkFailure ? Result.fail(bulkFailure) : Result.ok({ id: "task-1" })
        )
    };

    container.registerInstance(CmsModelContext, { getModel: () => MODEL, setModel: vi.fn() });
    container.registerInstance(DeleteEntryUseCase, deleteEntry);
    container.registerInstance(BulkActionUseCase, bulkAction);
    container.register(BulkDeletePresenter);

    return { deleteEntry, bulkAction, presenter: container.resolve(Abstraction) };
}

describe("BulkDeletePresenter", () => {
    it("trashes every item and reports each as a success", async () => {
        const { deleteEntry, presenter } = setup();

        await presenter.execute([entry("e1"), entry("e2")], false);

        expect(deleteEntry.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.results.map(result => result.status)).toEqual(["success", "success"]);
    });

    it("reports an entry whose trash was cancelled as a failure and continues with the rest", async () => {
        const { deleteEntry, presenter } = setup({ e1: new EntryActionCancelledError() });

        await presenter.execute([entry("e1"), entry("e2"), entry("e3")], false);

        expect(deleteEntry.execute).toHaveBeenCalledTimes(3);
        const byTitle = Object.fromEntries(
            presenter.vm.results.map(result => [result.title, result])
        );
        expect(byTitle["Title e1"].status).toBe("failure");
        expect(byTitle["Title e1"].message).toBe("The entry was not moved to trash.");
        expect(byTitle["Title e2"].status).toBe("success");
        expect(byTitle["Title e3"].status).toBe("success");
    });

    it("reports an entry whose trash failed with its id and error, and continues with the rest", async () => {
        const failure = new GatewayError({
            code: "Cms/Entry/NotAuthorized",
            message: "No access."
        });
        const { deleteEntry, presenter } = setup({ e1: failure });

        await presenter.execute([entry("e1"), entry("e2")], false);

        expect(deleteEntry.execute).toHaveBeenCalledTimes(2);
        const [first, second] = presenter.vm.results;
        expect(first).toMatchObject({
            status: "failure",
            id: "e1#0001",
            title: "Title e1",
            message: "No access.",
            error: failure
        });
        expect(second.status).toBe("success");
    });

    it("rejects with the error when the background bulk action fails", async () => {
        const failure = new GatewayError({ message: "Task failed." });
        const { presenter } = setup({}, failure);

        const error = await presenter.execute([entry("e1")], true).catch(e => e);

        expect(error).toBe(failure);
    });

    it("uses the background bulk action when all are selected", async () => {
        const { deleteEntry, bulkAction, presenter } = setup();

        await presenter.execute([entry("e1"), entry("e2")], true);

        expect(deleteEntry.execute).not.toHaveBeenCalled();
        expect(bulkAction.execute).toHaveBeenCalledWith({
            model: MODEL,
            action: "MoveToTrash",
            where: { id_in: ["e1#0001", "e2#0001"] }
        });
    });

    it("reports true after the per-item series ran", async () => {
        const { presenter } = setup();

        const started = await presenter.execute([entry("e1")], false);

        expect(started).toBe(true);
    });

    it("reports true once the background bulk action was started", async () => {
        const { presenter } = setup();

        const started = await presenter.execute([entry("e1")], true);

        expect(started).toBe(true);
    });
});
