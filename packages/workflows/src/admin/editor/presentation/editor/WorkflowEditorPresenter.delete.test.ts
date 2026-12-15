// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/admin";
import type { EditorWorkflow } from "~/admin/editor/domain/types.js";
import { createResultDeferred } from "~/admin/editor/testing/createResultDeferred.js";
import { createEditorPresenterSetup } from "~/admin/editor/testing/editorPresenterSetup.js";
import { createEditorWorkflow } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelPage } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelRow } from "~/admin/editor/testing/editorFixtures.js";

const blockingReview = (id: string) => {
    return {
        reviewId: id,
        model: "cms.article",
        targetId: `target-${id}`,
        targetRevisionId: `target-${id}#0001`,
        title: `Title ${id}`,
        stepPosition: 2,
        stepCount: 3,
        stepName: "Legal sign-off"
    };
};

describe("WorkflowEditorPresenter: delete (R278, QBZ-19)", () => {
    it("asks first, naming the workflow and the model", async () => {
        const { presenter, params, deleteWorkflow } = createEditorPresenterSetup();
        await presenter.init(params);

        presenter.requestDelete();

        expect(presenter.vm.dialog).toMatchObject({
            kind: "deleteWorkflow",
            testId: "delete-workflow-dialog",
            dismissible: true,
            icon: "delete",
            title: "Delete workflow?",
            body: "“Article review” will be removed from Article. New revisions can then be published without a review. Finished reviews keep their history.",
            confirmLabel: "Delete workflow",
            cancelLabel: "Cancel",
            destructive: true
        });
        presenter.cancelDialog();
        expect(presenter.vm.dialog).toBeNull();
        expect(deleteWorkflow.execute).not.toHaveBeenCalled();
    });

    it("has nothing to delete for a new unsaved draft", async () => {
        const setup = createEditorPresenterSetup();
        setup.listWorkflowModels.execute.mockResolvedValue(
            Result.ok(
                createWorkflowModelPage({ rows: [createWorkflowModelRow({ workflow: null })] })
            )
        );
        await setup.presenter.init(setup.params);
        setup.presenter.createWorkflow();

        setup.presenter.requestDelete();

        expect(setup.presenter.vm.dialog).toBeNull();
    });

    it("deletes on confirm: closes the draft, unbinds the row and toasts", async () => {
        const { presenter, params, deleteWorkflow, toasts, panel } = createEditorPresenterSetup();
        await presenter.init(params);
        presenter.requestDelete();

        await presenter.confirmDialog();

        expect(deleteWorkflow.execute).toHaveBeenCalledWith({ app: "cms", id: "workflow-1" });
        expect(presenter.vm.dialog).toBeNull();
        expect(presenter.vm.header).toBeNull();
        expect(presenter.vm.empty?.title).toBe("Article has no workflow");
        expect(panel.vm.rows[0]).toMatchObject({ bound: false, subLine: "No workflow" });
        expect(toasts.success).toHaveBeenCalledWith("Workflow deleted");
    });

    it("shows the dialog busy while the delete runs", async () => {
        const { presenter, params, deleteWorkflow } = createEditorPresenterSetup();
        await presenter.init(params);
        const pending = createResultDeferred<EditorWorkflow>();
        deleteWorkflow.execute.mockReturnValue(pending.promise);
        presenter.requestDelete();

        const running = presenter.confirmDialog();

        expect(presenter.vm.dialog?.busy).toBe(true);
        pending.resolve(createEditorWorkflow());
        await running;
        expect(presenter.vm.dialog).toBeNull();
    });

    it("explains why a workflow with running reviews cannot be deleted (singular, with reassign)", async () => {
        const { presenter, params, deleteWorkflow, app, toasts } = createEditorPresenterSetup({
            reassign: true
        });
        await presenter.init(params);
        deleteWorkflow.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    code: "Workflows/Workflow/HasActiveReviews",
                    message: "Has reviews.",
                    data: { count: 1, reviews: [blockingReview("r1")] }
                })
            )
        );
        presenter.requestDelete();

        await presenter.confirmDialog();

        expect(presenter.vm.dialog).toEqual({
            kind: "blockedDelete",
            testId: "blocked-delete-dialog",
            dismissible: true,
            icon: "block",
            title: "This workflow can't be deleted yet",
            body: "1 review using “Article review” is in progress. Wait for it to finish, or open it and cancel it. Then try again.",
            note: null,
            reviews: [
                {
                    reviewId: "r1",
                    title: "Title r1",
                    position: "Step 2 of 3 · Legal sign-off",
                    url: "/content/target-r1/target-r1#0001"
                }
            ],
            confirmLabel: null,
            cancelLabel: "Close",
            destructive: false,
            cancelDestructive: false,
            busy: false
        });
        expect(app.contentAdapter.getContentUrl).toHaveBeenCalledWith({
            namespace: "cms.article",
            targetId: "target-r1",
            targetRevisionId: "target-r1#0001",
            contentTypeId: null
        });
        expect(toasts.success).not.toHaveBeenCalled();

        presenter.cancelDialog();
        expect(presenter.vm.dialog).toBeNull();
        expect(presenter.vm.header?.name).toBe("Article review");
    });

    it("counts in the plural, lists at most five reviews and sends a viewer without reassign elsewhere", async () => {
        const { presenter, params, deleteWorkflow } = createEditorPresenterSetup();
        await presenter.init(params);
        const reviews = ["r1", "r2", "r3", "r4", "r5", "r6"].map(blockingReview);
        deleteWorkflow.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    code: "Workflows/Workflow/HasActiveReviews",
                    message: "Has reviews.",
                    data: { count: 9, reviews }
                })
            )
        );
        presenter.requestDelete();

        await presenter.confirmDialog();

        expect(presenter.vm.dialog?.body).toBe(
            "9 reviews using “Article review” are in progress. Wait for them to finish, or ask someone with Reassign and operate to cancel them. Then try again."
        );
        expect(presenter.vm.dialog?.reviews).toHaveLength(5);
        expect(presenter.vm.dialog?.note).toBeNull();
    });

    it("treats a workflow that is already gone as deleted", async () => {
        const { presenter, params, deleteWorkflow } = createEditorPresenterSetup();
        await presenter.init(params);
        deleteWorkflow.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    code: "Workflows/Workflow/NotFound",
                    message: "Not found.",
                    data: { id: "workflow-1" }
                })
            )
        );
        presenter.requestDelete();

        await presenter.confirmDialog();

        expect(presenter.vm.header).toBeNull();
    });

    it("closes the dialog and toasts the server message for any other server error", async () => {
        const { presenter, params, deleteWorkflow, toasts } = createEditorPresenterSetup();
        await presenter.init(params);
        deleteWorkflow.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    code: "Workflows/Workflow/Persistence",
                    message: "Disk full.",
                    data: null
                })
            )
        );
        presenter.requestDelete();

        await presenter.confirmDialog();

        expect(toasts.error).toHaveBeenCalledWith("Disk full.");
        expect(presenter.vm.dialog).toBeNull();
        expect(presenter.vm.header?.name).toBe("Article review");
    });

    it("toasts that nothing was changed when the server did not respond", async () => {
        const { presenter, params, deleteWorkflow, toasts } = createEditorPresenterSetup();
        await presenter.init(params);
        deleteWorkflow.execute.mockResolvedValue(
            Result.fail(new DomainError({ message: "Failed to fetch" }))
        );
        presenter.requestDelete();

        await presenter.confirmDialog();

        expect(toasts.error).toHaveBeenCalledWith(
            "The server did not respond, so nothing was changed. Try again."
        );
        expect(presenter.vm.header?.name).toBe("Article review");
    });
});

describe("WorkflowEditorPresenter: delete edge cases (R278, QBZ-19)", () => {
    it("deletes once for two clicks and ignores Cancel while the delete runs", async () => {
        const { presenter, params, deleteWorkflow, toasts } = createEditorPresenterSetup();
        await presenter.init(params);
        const pending = createResultDeferred<EditorWorkflow>();
        deleteWorkflow.execute.mockReturnValue(pending.promise);
        presenter.requestDelete();

        const first = presenter.confirmDialog();
        await presenter.confirmDialog();
        presenter.cancelDialog();

        expect(deleteWorkflow.execute).toHaveBeenCalledTimes(1);
        expect(presenter.vm.dialog?.busy).toBe(true);

        pending.resolve(createEditorWorkflow());
        await first;

        expect(toasts.success).toHaveBeenCalledTimes(1);
        expect(presenter.vm.dialog).toBeNull();
    });

    it("still explains a block when the server lists no readable review", async () => {
        const { presenter, params, deleteWorkflow } = createEditorPresenterSetup();
        await presenter.init(params);
        deleteWorkflow.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    code: "Workflows/Workflow/HasActiveReviews",
                    message: "Has reviews.",
                    data: { count: 3, reviews: [] }
                })
            )
        );
        presenter.requestDelete();

        await presenter.confirmDialog();

        expect(presenter.vm.dialog?.body).toContain(
            "3 reviews using “Article review” are in progress."
        );
        expect(presenter.vm.dialog?.reviews).toEqual([]);
        expect(presenter.vm.dialog?.note).toBeNull();
        expect(presenter.vm.dialog?.confirmLabel).toBeNull();
    });

    it("toasts nothing when the editor was disposed while the delete ran", async () => {
        const { presenter, params, deleteWorkflow, toasts } = createEditorPresenterSetup();
        await presenter.init(params);
        const pending = createResultDeferred<EditorWorkflow>();
        deleteWorkflow.execute.mockReturnValue(pending.promise);
        presenter.requestDelete();

        const deleting = presenter.confirmDialog();
        presenter.dispose();
        pending.resolve(createEditorWorkflow());
        await deleting;

        expect(toasts.success).not.toHaveBeenCalled();
    });
});
