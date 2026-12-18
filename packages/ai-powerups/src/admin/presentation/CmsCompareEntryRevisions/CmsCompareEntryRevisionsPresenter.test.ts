// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { RevisionsListPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/revisionsList/abstractions.js";
import { CompareEntryRevisionsUseCase } from "~/admin/features/compareEntryRevisions/abstractions.js";
import { CmsCompareEntryRevisionsPresenter } from "./abstractions.js";
import { CmsCompareEntryRevisionsPresenterImplementation } from "./CmsCompareEntryRevisionsPresenter.js";

const setup = () => {
    const execute = vi.fn(async () => Result.ok({ html: "<p>Changed</p>", summary: "Changed" }));
    const container = new Container();
    container.registerInstance(RevisionsListPresenter, {
        vm: { revisions: [] }
    } as unknown as RevisionsListPresenter.Interface);
    container.registerInstance(CompareEntryRevisionsUseCase, {
        execute
    } as unknown as CompareEntryRevisionsUseCase.Interface);
    container.register(CmsCompareEntryRevisionsPresenterImplementation);
    const presenter = container.resolve(CmsCompareEntryRevisionsPresenter);
    return { presenter, execute };
};

describe("CmsCompareEntryRevisionsPresenter", () => {
    it("compares the drawer's two picked revisions", async () => {
        const { presenter, execute } = setup();
        presenter.showDrawer();
        presenter.toggleRevision("e1#0001");
        presenter.toggleRevision("e1#0002");

        await presenter.compare("article");

        expect(execute).toHaveBeenCalledWith({
            modelId: "article",
            revisionId1: "e1#0001",
            revisionId2: "e1#0002"
        });
        expect(presenter.vm).toMatchObject({ drawerVisible: false, dialogVisible: true });
        expect(presenter.vm.result?.summary).toBe("Changed");
    });

    it("compares given revisions without touching the drawer's selection", async () => {
        const { presenter, execute } = setup();
        presenter.toggleRevision("e1#0003");

        await presenter.compareRevisions("article", "e1#0001", "e1#0002");

        expect(execute).toHaveBeenCalledWith({
            modelId: "article",
            revisionId1: "e1#0001",
            revisionId2: "e1#0002"
        });
        expect(presenter.vm.selectedIds).toEqual(["e1#0003"]);
        expect(presenter.vm.dialogVisible).toBe(true);
    });
});
