// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/admin";
import { createEditorPresenterSetup } from "~/admin/editor/testing/editorPresenterSetup.js";
import { createEditorWorkflow } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelPage } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelRow } from "~/admin/editor/testing/editorFixtures.js";

const ARTICLE = createWorkflowModelRow({
    model: "cms.article",
    modelId: "article",
    name: "Article",
    workflow: { id: "workflow-1", name: "Article review", stepCount: 1 }
});
const PRESS = createWorkflowModelRow({
    model: "cms.press",
    modelId: "press",
    name: "Press",
    workflow: { id: "workflow-2", name: "Press approval", stepCount: 1 }
});
const BLOG = createWorkflowModelRow({
    model: "cms.blog",
    modelId: "blog",
    name: "Blog",
    workflow: null
});

const setupWithThreeModels = () => {
    const setup = createEditorPresenterSetup();
    setup.listWorkflowModels.execute.mockResolvedValue(
        Result.ok(createWorkflowModelPage({ rows: [ARTICLE, PRESS, BLOG] }))
    );
    setup.getWorkflow.execute.mockImplementation(async params => {
        if (params.id === "workflow-2") {
            return Result.ok(
                createEditorWorkflow({
                    id: "workflow-2",
                    name: "Press approval",
                    models: ["cms.press"]
                })
            );
        }
        return Result.ok(createEditorWorkflow());
    });
    return setup;
};

describe("WorkflowEditorPresenter: row menu", () => {
    it("Create workflow opens the model and starts a new draft for it", async () => {
        const { presenter, params } = setupWithThreeModels();
        await presenter.init(params);

        await presenter.createWorkflowForModel("blog");

        expect(presenter.vm.detail).toBe("workflow");
        expect(presenter.vm.header?.name).toBe("Blog review");
        expect(presenter.getNamespace()).toBe("cms.blog");
    });

    it("Delete workflow opens the model and asks to delete its workflow", async () => {
        const { presenter, params } = setupWithThreeModels();
        await presenter.init(params);

        await presenter.requestDeleteWorkflowForModel("press");

        expect(presenter.vm.dialog).toMatchObject({
            kind: "deleteWorkflow",
            title: "Delete workflow?",
            confirmLabel: "Delete workflow"
        });
        expect(presenter.vm.dialog?.body).toContain("“Press approval” will be removed from Press.");
    });

    it("Delete workflow for the open model asks at once", async () => {
        const { presenter, params, getWorkflow } = setupWithThreeModels();
        await presenter.init(params);
        getWorkflow.execute.mockClear();

        await presenter.requestDeleteWorkflowForModel("article");

        expect(getWorkflow.execute).not.toHaveBeenCalled();
        expect(presenter.vm.dialog?.kind).toBe("deleteWorkflow");
    });

    it("does nothing while a dialog is open", async () => {
        const { presenter, params } = setupWithThreeModels();
        await presenter.init(params);
        presenter.requestDelete();

        await presenter.createWorkflowForModel("blog");

        expect(presenter.vm.dialog?.kind).toBe("deleteWorkflow");
        expect(presenter.getNamespace()).toBe("cms.article");
    });

    it("asks before leaving a dirty draft and opens nothing else yet", async () => {
        const { presenter, params } = setupWithThreeModels();
        await presenter.init(params);
        presenter.setName("Changed");

        await presenter.requestDeleteWorkflowForModel("press");

        expect(presenter.vm.dialog?.kind).not.toBe("deleteWorkflow");
        expect(presenter.vm.dialog).not.toBeNull();
        expect(presenter.getNamespace()).toBe("cms.article");
    });
});
