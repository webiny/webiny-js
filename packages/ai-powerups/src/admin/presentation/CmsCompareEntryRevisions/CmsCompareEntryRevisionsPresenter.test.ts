// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { CompareEntryRevisionsUseCase } from "~/admin/features/compareEntryRevisions/abstractions.js";
import { CmsCompareEntryRevisionsPresenter } from "./abstractions.js";
import { CmsCompareEntryRevisionsPresenterImplementation } from "./CmsCompareEntryRevisionsPresenter.js";

const setup = () => {
    const execute = vi.fn(async () => Result.ok({ html: "<p>Changed</p>", summary: "Changed" }));
    const container = new Container();
    container.registerInstance(CompareEntryRevisionsUseCase, {
        execute
    } as unknown as CompareEntryRevisionsUseCase.Interface);
    container.register(CmsCompareEntryRevisionsPresenterImplementation);
    const presenter = container.resolve(CmsCompareEntryRevisionsPresenter);
    return { presenter, execute };
};

describe("CmsCompareEntryRevisionsPresenter", () => {
    it("compares the given revisions and shows the result in the dialog", async () => {
        const { presenter, execute } = setup();

        await presenter.compareRevisions("article", "e1#0001", "e1#0002");

        expect(execute).toHaveBeenCalledWith({
            modelId: "article",
            revisionId1: "e1#0001",
            revisionId2: "e1#0002"
        });
        expect(presenter.vm.dialogVisible).toBe(true);
        expect(presenter.vm.result?.summary).toBe("Changed");
    });

    it("forgets the result when the dialog closes", async () => {
        const { presenter } = setup();
        await presenter.compareRevisions("article", "e1#0001", "e1#0002");

        presenter.hideDialog();

        expect(presenter.vm).toMatchObject({ dialogVisible: false, result: null, error: null });
    });
});
