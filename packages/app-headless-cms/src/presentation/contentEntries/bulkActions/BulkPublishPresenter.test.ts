/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry, CmsModel } from "~/types.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { PublishEntryUseCase } from "~/features/contentEntry/publishEntry/abstractions.js";
import { BulkActionUseCase } from "~/features/contentEntry/bulkAction/abstractions.js";
import { BulkPublishPresenter as Abstraction } from "./abstractions.js";
import { BulkPublishPresenter } from "./BulkPublishPresenter.js";

const MODEL = { modelId: "article", singularApiName: "Article" } as CmsModel;

function entry(entryId: string): CmsContentEntry {
    return {
        id: `${entryId}#0001`,
        entryId,
        meta: { title: `Title ${entryId}` }
    } as CmsContentEntry;
}

function setup(failures: Record<string, GatewayError> = {}, bulkFailure?: GatewayError) {
    const container = new Container();
    const publishEntry = {
        execute: vi.fn(async (params: { revisionId: string }) => {
            const failure = failures[params.revisionId];
            return failure ? Result.fail(failure) : Result.ok({ id: params.revisionId });
        })
    };
    const bulkAction = {
        execute: vi.fn(async () =>
            bulkFailure ? Result.fail(bulkFailure) : Result.ok({ id: "task-1" })
        )
    };

    container.registerInstance(CmsModelContext, { getModel: () => MODEL, setModel: vi.fn() });
    container.registerInstance(
        PublishEntryUseCase,
        publishEntry as unknown as PublishEntryUseCase.Interface
    );
    container.registerInstance(BulkActionUseCase, bulkAction);
    container.register(BulkPublishPresenter);

    return { publishEntry, bulkAction, presenter: container.resolve(Abstraction) };
}

describe("BulkPublishPresenter", () => {
    it("reports a failed entry with its id and error, and still publishes the rest", async () => {
        const failure = new GatewayError({
            code: "Cms/Entry/ValidationError",
            message: "Validation failed.",
            data: { fieldId: "title" }
        });
        const { publishEntry, presenter } = setup({ "e1#0001": failure });

        await presenter.execute([entry("e1"), entry("e2")], false);

        expect(publishEntry.execute).toHaveBeenCalledTimes(2);
        const [first, second] = presenter.vm.results;
        expect(first).toMatchObject({
            status: "failure",
            id: "e1#0001",
            title: "Title e1",
            message: "Validation failed.",
            error: failure
        });
        expect(first.error?.is("Cms/Entry/ValidationError")).toBe(true);
        expect(second).toMatchObject({ status: "success", id: "e2#0001" });
        expect(presenter.vm.processing).toBe(false);
    });

    it("rejects with the error when the background bulk action fails", async () => {
        const failure = new GatewayError({ message: "Task failed." });
        const { presenter } = setup({}, failure);

        const error = await presenter.execute([entry("e1")], true).catch(e => e);

        expect(error).toBe(failure);
        expect(presenter.vm.processing).toBe(false);
    });
});
