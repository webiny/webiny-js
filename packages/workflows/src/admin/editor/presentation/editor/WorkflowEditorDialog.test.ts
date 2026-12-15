import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WorkflowEditorDialog } from "./WorkflowEditorDialog.js";

describe("WorkflowEditorDialog.conflict (D131)", () => {
    it("names who saved and which workflow", () => {
        expect(
            WorkflowEditorDialog.conflict({
                savedByName: "Grace Hopper",
                workflowName: "Article review"
            })
        ).toEqual({
            kind: "conflict",
            testId: "conflict-dialog",
            dismissible: true,
            icon: "sync_problem",
            title: "Someone else changed this workflow",
            body: "Grace Hopper saved a newer version of “Article review” while you were editing, so your changes were not saved. Reload to get the latest version. Reloading discards your unsaved changes.",
            note: null,
            reviews: [],
            confirmLabel: "Reload workflow",
            cancelLabel: "Keep editing",
            destructive: false,
            cancelDestructive: false,
            busy: false
        });
    });

    it("says this workflow for an unnamed workflow", () => {
        expect(
            WorkflowEditorDialog.conflict({ savedByName: "Someone", workflowName: " " }).body
        ).toContain("Someone saved a newer version of “this workflow” while");
    });
});

describe("WorkflowEditorDialog.deleted (QBZ-94)", () => {
    it("offers to save as new or discard", () => {
        expect(
            WorkflowEditorDialog.deleted({ workflowName: "Article review", modelName: "Article" })
        ).toEqual({
            kind: "deleted",
            testId: "deleted-dialog",
            dismissible: false,
            icon: "delete_forever",
            title: "This workflow was deleted",
            body: "“Article review” was deleted while you were editing, so your changes were not saved. Save them as a new workflow for Article, or discard them.",
            note: null,
            reviews: [],
            confirmLabel: "Save as new workflow",
            cancelLabel: "Discard changes",
            destructive: false,
            cancelDestructive: true,
            busy: false
        });
    });
});

describe("WorkflowEditorDialog.deleteWorkflow (QBZ-19)", () => {
    it("names the workflow and the model", () => {
        expect(
            WorkflowEditorDialog.deleteWorkflow({
                workflowName: "Article review",
                modelName: "Article"
            })
        ).toEqual({
            kind: "deleteWorkflow",
            testId: "delete-workflow-dialog",
            dismissible: true,
            icon: "delete",
            title: "Delete workflow?",
            body: "“Article review” will be removed from Article. New revisions can then be published without a review. Finished reviews keep their history.",
            note: null,
            reviews: [],
            confirmLabel: "Delete workflow",
            cancelLabel: "Cancel",
            destructive: true,
            cancelDestructive: false,
            busy: false
        });
    });
});

describe("WorkflowEditorDialog.blockedDelete (QBZ-19)", () => {
    const reviews = [
        {
            reviewId: "r1",
            title: "Spring campaign",
            position: "Step 2 of 3 · Legal sign-off",
            url: "/a"
        }
    ];

    it("counts in the singular and offers Close only", () => {
        const dialog = WorkflowEditorDialog.blockedDelete({
            workflowName: "Article review",
            count: 1,
            reviews,
            canReassign: true
        });

        expect(dialog).toEqual({
            kind: "blockedDelete",
            testId: "blocked-delete-dialog",
            dismissible: true,
            icon: "block",
            title: "This workflow can't be deleted yet",
            body: "1 review using “Article review” is in progress. Wait for it to finish, or open it and cancel it. Then try again.",
            note: null,
            reviews,
            confirmLabel: null,
            cancelLabel: "Close",
            destructive: false,
            cancelDestructive: false,
            busy: false
        });
    });

    it("counts in the plural and sends a viewer without reassign to someone who has it", () => {
        const dialog = WorkflowEditorDialog.blockedDelete({
            workflowName: "Article review",
            count: 7,
            reviews,
            canReassign: false
        });

        expect(dialog.body).toBe(
            "7 reviews using “Article review” are in progress. Wait for them to finish, or ask someone with Reassign and operate to cancel them. Then try again."
        );
        expect(dialog.note).toBeNull();
    });
});

describe("WorkflowEditorDialog.reloadWorkflow (QBZ-18)", () => {
    it("names the model and the existing workflow", () => {
        expect(
            WorkflowEditorDialog.reloadWorkflow({
                modelName: "Article",
                workflowName: "Article approval"
            })
        ).toEqual({
            kind: "reloadWorkflow",
            testId: "reload-workflow-dialog",
            dismissible: true,
            icon: "refresh",
            title: "Reload workflow?",
            body: "Your unsaved draft for Article is lost, and the existing workflow “Article approval” opens.",
            note: null,
            reviews: [],
            confirmLabel: "Reload",
            cancelLabel: "Keep editing",
            destructive: true,
            cancelDestructive: false,
            busy: false
        });
    });
});

describe("WorkflowEditorDialog.deleteStep (QBZ-12 prototype copy)", () => {
    it("names the step", () => {
        expect(WorkflowEditorDialog.deleteStep("Legal sign-off")).toEqual({
            kind: "deleteStep",
            testId: "delete-step-dialog",
            dismissible: true,
            icon: "delete",
            title: "Delete step?",
            body: "“Legal sign-off” is removed from this workflow when you save. Reviews already running are not affected.",
            note: null,
            reviews: [],
            confirmLabel: "Delete step",
            cancelLabel: "Cancel",
            destructive: true,
            cancelDestructive: false,
            busy: false
        });
    });

    it("says Untitled step for a step with no title", () => {
        expect(WorkflowEditorDialog.deleteStep("").body).toBe(
            "“Untitled step” is removed from this workflow when you save. Reviews already running are not affected."
        );
    });
});

describe("WorkflowEditorDialog.discardChanges (R279, QBZ-17)", () => {
    it("names the workflow", () => {
        expect(WorkflowEditorDialog.discardChanges("Article review")).toEqual({
            kind: "discardChanges",
            testId: "discard-changes-dialog",
            dismissible: true,
            icon: "warning",
            title: "Discard unsaved changes?",
            body: "You have unsaved changes to “Article review”. If you leave this workflow now, they are lost.",
            note: null,
            reviews: [],
            confirmLabel: "Discard changes",
            cancelLabel: "Keep editing",
            destructive: true,
            cancelDestructive: false,
            busy: false
        });
    });

    it("says this workflow when the workflow has no name", () => {
        expect(WorkflowEditorDialog.discardChanges("").body).toBe(
            "You have unsaved changes to “this workflow”. If you leave this workflow now, they are lost."
        );
        expect(WorkflowEditorDialog.discardChanges("  ").body).toContain("“this workflow”");
    });
});
