// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import type { EditorStepType } from "~/admin/editor/domain/types.js";
import type { EditorWorkflow } from "~/admin/editor/domain/types.js";
import { createResultDeferred } from "~/admin/editor/testing/createResultDeferred.js";
import { createEditorPresenterSetup } from "~/admin/editor/testing/editorPresenterSetup.js";
import { createEditorStepType } from "~/admin/editor/testing/editorFixtures.js";
import { createEditorWorkflow } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelPage } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelRow } from "~/admin/editor/testing/editorFixtures.js";

afterEach(() => {
    vi.useRealTimers();
});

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

describe("WorkflowEditorPresenter: open a model (R279)", () => {
    it("loads the bound workflow of another model when the draft is clean", async () => {
        const { presenter, params, getWorkflow, panel } = setupWithThreeModels();
        await presenter.init(params);

        await presenter.selectModel("press");

        expect(getWorkflow.execute).toHaveBeenLastCalledWith({ app: "cms", id: "workflow-2" });
        expect(presenter.vm.header?.name).toBe("Press approval");
        expect(presenter.vm.header?.appliesTo).toBe(
            "Applies to Press (CMS) · Created by Ada Lovelace on 17.10.2026"
        );
        expect(panel.vm.rows.map(row => row.active)).toEqual([false, true, false]);
        expect(presenter.vm.dialog).toBeNull();
    });

    it("shows the empty state for a model without a workflow", async () => {
        const { presenter, params } = setupWithThreeModels();
        await presenter.init(params);

        await presenter.selectModel("blog");

        expect(presenter.vm.header).toBeNull();
        expect(presenter.vm.empty?.title).toBe("Blog has no workflow");
        expect(presenter.vm.flow).toEqual({ steps: [], stepsError: null, modelName: "" });
    });

    it("does nothing for the model that is already open", async () => {
        const { presenter, params, getWorkflow } = setupWithThreeModels();
        await presenter.init(params);
        getWorkflow.execute.mockClear();

        await presenter.selectModel("article");

        expect(getWorkflow.execute).not.toHaveBeenCalled();
    });

    it("asks before leaving a dirty draft and keeps editing on cancel (QBZ-17)", async () => {
        const { presenter, params, getWorkflow } = setupWithThreeModels();
        await presenter.init(params);
        presenter.setName("Changed");
        getWorkflow.execute.mockClear();

        await presenter.selectModel("press");

        expect(presenter.vm.dialog).toEqual({
            kind: "discardChanges",
            testId: "discard-changes-dialog",
            dismissible: true,
            icon: "warning",
            title: "Discard unsaved changes?",
            body: "You have unsaved changes to “Changed”. If you leave this workflow now, they are lost.",
            note: null,
            reviews: [],
            confirmLabel: "Discard changes",
            cancelLabel: "Keep editing",
            destructive: true,
            cancelDestructive: false,
            busy: false
        });
        expect(getWorkflow.execute).not.toHaveBeenCalled();

        presenter.cancelDialog();

        expect(presenter.vm.dialog).toBeNull();
        expect(presenter.vm.header?.name).toBe("Changed");
        expect(presenter.vm.header?.dirty).toBe(true);
    });

    it("discards the draft and opens the model on confirm", async () => {
        const { presenter, params, getWorkflow } = setupWithThreeModels();
        await presenter.init(params);
        presenter.setName("Changed");
        await presenter.selectModel("press");

        await presenter.confirmDialog();

        expect(getWorkflow.execute).toHaveBeenLastCalledWith({ app: "cms", id: "workflow-2" });
        expect(presenter.vm.dialog).toBeNull();
        expect(presenter.vm.header?.name).toBe("Press approval");
        expect(presenter.vm.header?.dirty).toBe(false);
    });

    it("closes the dialog on confirm when a search dropped the pending model's row", async () => {
        const { presenter, params, listWorkflowModels, panel } = setupWithThreeModels();
        await presenter.init(params);
        presenter.setName("Changed");
        await presenter.selectModel("press");
        expect(presenter.vm.dialog).not.toBeNull();
        listWorkflowModels.execute.mockResolvedValue(
            Result.ok(createWorkflowModelPage({ rows: [BLOG] }))
        );
        vi.useFakeTimers();
        panel.setSearch("blog");
        await vi.advanceTimersByTimeAsync(250);

        await presenter.confirmDialog();

        expect(presenter.vm.dialog).toBeNull();
    });

    it("asks before leaving a new unsaved draft", async () => {
        const { presenter, params } = setupWithThreeModels();
        await presenter.init(params);
        await presenter.selectModel("blog");
        presenter.createWorkflow();

        await presenter.selectModel("press");

        expect(presenter.vm.dialog?.kind).toBe("discardChanges");
    });

    it("unbinds the row and shows the empty state when the bound workflow was deleted", async () => {
        const { presenter, params, getWorkflow, panel } = setupWithThreeModels();
        await presenter.init(params);
        getWorkflow.execute.mockResolvedValueOnce(
            Result.fail(
                new DomainError({
                    message: "Workflow not found.",
                    code: "Workflows/Workflow/NotFound",
                    data: { id: "workflow-2" }
                })
            )
        );

        await presenter.selectModel("press");

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.empty?.title).toBe("Press has no workflow");
        expect(panel.vm.rows[1]).toMatchObject({ bound: false, subLine: "No workflow" });
    });

    it("fails the page when the workflow does not load, and retry opens that model again", async () => {
        const { presenter, params, getWorkflow, panel } = setupWithThreeModels();
        await presenter.init(params);
        getWorkflow.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "The server did not respond." }))
        );

        await presenter.selectModel("press");

        expect(presenter.vm.status).toBe("failed");
        expect(presenter.vm.error).toBe("The server did not respond.");

        await presenter.retry();

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.header?.name).toBe("Press approval");
        expect(panel.vm.rows.map(row => row.active)).toEqual([false, true, false]);
    });

    it("ignores the answer of a model that is no longer the open one", async () => {
        const { presenter, params, getWorkflow, panel } = setupWithThreeModels();
        await presenter.init(params);
        const slow = createResultDeferred<EditorWorkflow>();
        getWorkflow.execute.mockReturnValueOnce(slow.promise);

        const pendingPress = presenter.selectModel("press");
        await presenter.selectModel("article");
        slow.resolve(
            createEditorWorkflow({
                id: "workflow-2",
                name: "Press approval",
                models: ["cms.press"]
            })
        );
        await pendingPress;

        expect(presenter.vm.header?.name).toBe("Article review");
        expect(panel.vm.rows.map(row => row.active)).toEqual([true, false, false]);
    });

    it("keeps a model picked while the editor still loads its lists instead of opening the first one", async () => {
        const { presenter, panel, params, getWorkflow, listStepTypes, listWorkflowModels } =
            setupWithThreeModels();
        const stepTypes = createResultDeferred<EditorStepType[]>();
        listStepTypes.execute.mockReturnValueOnce(stepTypes.promise);

        const pendingInit = presenter.init(params);
        await vi.waitFor(() => expect(presenter.vm.status).toBe("ready"));
        expect(listWorkflowModels.execute).toHaveBeenCalledTimes(1);

        await presenter.selectModel("press");
        stepTypes.resolve([createEditorStepType({ type: "review", title: "Review" })]);
        await pendingInit;

        expect(getWorkflow.execute).toHaveBeenCalledTimes(1);
        expect(getWorkflow.execute).toHaveBeenLastCalledWith({ app: "cms", id: "workflow-2" });
        expect(presenter.vm.header?.name).toBe("Press approval");
        expect(panel.vm.rows.map(row => row.active)).toEqual([false, true, false]);
    });

    it("keeps a model picked while the first model loads when the first answers last", async () => {
        const { presenter, params, getWorkflow, panel } = setupWithThreeModels();
        const article = createResultDeferred<EditorWorkflow>();
        const press = createResultDeferred<EditorWorkflow>();
        getWorkflow.execute.mockReturnValueOnce(article.promise);
        getWorkflow.execute.mockReturnValueOnce(press.promise);

        const pendingInit = presenter.init(params);
        await vi.waitFor(() => expect(getWorkflow.execute).toHaveBeenCalledTimes(1));
        const pendingPress = presenter.selectModel("press");

        press.resolve(
            createEditorWorkflow({
                id: "workflow-2",
                name: "Press approval",
                models: ["cms.press"]
            })
        );
        await pendingPress;
        article.resolve(createEditorWorkflow());
        await pendingInit;

        expect(presenter.vm.header?.name).toBe("Press approval");
        expect(panel.vm.rows.map(row => row.active)).toEqual([false, true, false]);
    });

    it("ignores a failure of the first model that arrives after another model was picked", async () => {
        const { presenter, params, getWorkflow, panel } = setupWithThreeModels();
        const article = createResultDeferred<EditorWorkflow>();
        getWorkflow.execute.mockReturnValueOnce(article.promise);

        const pendingInit = presenter.init(params);
        await vi.waitFor(() => expect(getWorkflow.execute).toHaveBeenCalledTimes(1));
        await presenter.selectModel("press");
        article.reject(new Error("The server did not respond."));
        await pendingInit;

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.header?.name).toBe("Press approval");
        expect(panel.vm.rows.map(row => row.active)).toEqual([false, true, false]);
    });

    it("shows the open workflow's step count in its row", async () => {
        const { presenter, params, panel } = setupWithThreeModels();
        await presenter.init(params);

        expect(panel.vm.rows[0].subLine).toBe("1 step");
        expect(panel.vm.rows[1].subLine).toBe("1 step");
    });
});
