// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import { createEditorPresenterSetup } from "~/admin/editor/testing/editorPresenterSetup.js";
import { createWorkflowModelPage } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelRow } from "~/admin/editor/testing/editorFixtures.js";
import { createTestInspection } from "~/admin/editor/testing/routingStepFixtures.js";

afterEach(() => {
    vi.useRealTimers();
});

const openedSetup = async () => {
    const setup = createEditorPresenterSetup();
    setup.listAppFolders.execute.mockResolvedValue(Result.ok([]));
    setup.folderExists.execute.mockResolvedValue(Result.ok(true));
    await setup.presenter.init(setup.params);
    setup.listWorkflowUsers.execute.mockClear();
    return setup;
};

describe("WorkflowEditorPresenter: model id and folder type (R292, R300)", () => {
    it("returns the selected row's bare model id, null before a model is open", async () => {
        const setup = createEditorPresenterSetup();
        setup.listAppFolders.execute.mockResolvedValue(Result.ok([]));
        setup.folderExists.execute.mockResolvedValue(Result.ok(true));
        expect(setup.presenter.getModelId()).toBeNull();

        await setup.presenter.init(setup.params);

        expect(setup.presenter.getModelId()).toBe("article");
        expect(setup.presenter.getNamespace()).toBe("cms.article");
    });

    it("returns the row's own id for Website Builder, where the gateway ignores it", async () => {
        const setup = createEditorPresenterSetup({ appKind: "wb" });
        setup.listWorkflowModels.execute.mockResolvedValue(
            Result.ok(
                createWorkflowModelPage({
                    rows: [
                        createWorkflowModelRow({
                            model: "wb.page",
                            modelId: "page",
                            name: "Pages",
                            workflow: { id: "workflow-1", name: "Pages review", stepCount: 1 }
                        })
                    ]
                })
            )
        );
        setup.listAppFolders.execute.mockResolvedValue(Result.ok([]));
        setup.folderExists.execute.mockResolvedValue(Result.ok(true));

        await setup.presenter.init(setup.params);

        expect(setup.presenter.getModelId()).toBe("page");
    });

    it("asks the adapter for the folder type of the open model", async () => {
        const setup = createEditorPresenterSetup();
        setup.listAppFolders.execute.mockResolvedValue(Result.ok([]));
        setup.folderExists.execute.mockResolvedValue(Result.ok(true));
        setup.app.getFolderType.mockReturnValue("cms:article");
        await setup.presenter.init(setup.params);

        const type = setup.referenceOptions.vm.folderType;

        expect(type).toBe("cms:article");
        expect(setup.app.getFolderType).toHaveBeenCalledWith("article");
    });
});

describe("WorkflowEditorPresenter: inspectRouting (R300)", () => {
    const stepConfig = {
        teams: ["team-1"],
        assignment: { strategy: "none", allowManualPick: false, rules: [] }
    };

    it("adds the model id and passes the answer through", async () => {
        const setup = await openedSetup();
        const inspection = createTestInspection();
        setup.inspectRouting.execute.mockResolvedValue(Result.ok(inspection));

        const result = await setup.presenter.inspectRouting({
            stepConfig,
            requesterId: "user-1",
            folderId: "f1"
        });

        expect(setup.inspectRouting.execute).toHaveBeenCalledWith({
            app: "cms",
            stepConfig,
            requesterId: "user-1",
            folderId: "f1",
            modelId: "article"
        });
        expect(result.value).toBe(inspection);
    });

    it("returns the use case's failed result", async () => {
        const setup = await openedSetup();
        const failure = new DomainError({
            message: "Rule needs a target.",
            code: "Workflows/Workflow/Validation",
            data: null
        });
        setup.inspectRouting.execute.mockResolvedValue(Result.fail(failure));

        const result = await setup.presenter.inspectRouting({
            stepConfig,
            requesterId: "user-1",
            folderId: null
        });

        expect(result.error).toBe(failure);
    });

    it("fails when the editor is not open", async () => {
        const setup = createEditorPresenterSetup();

        const result = await setup.presenter.inspectRouting({
            stepConfig,
            requesterId: "user-1",
            folderId: null
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.message).toBe("The editor is not open.");
        expect(setup.inspectRouting.execute).not.toHaveBeenCalled();
    });
});
