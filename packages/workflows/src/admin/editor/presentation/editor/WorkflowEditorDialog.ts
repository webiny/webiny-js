import type { DialogReviewVm } from "./abstractions.js";
import type { WorkflowEditorDialogVm } from "./abstractions.js";

export interface BlockedDeleteDialogParams {
    workflowName: string;
    // The exact number of reviews in progress, which may exceed the listed ones.
    count: number;
    reviews: DialogReviewVm[];
    // Whether the viewer has the workflows `reassign` permission (QBZ-19).
    canReassign: boolean;
}

export interface ConflictDialogParams {
    // The display name of whoever saved the newer version, `Someone` when unknown (Q43).
    savedByName: string;
    workflowName: string;
}

export interface DeletedDialogParams {
    workflowName: string;
    modelName: string;
}

export interface DeleteWorkflowDialogParams {
    workflowName: string;
    modelName: string;
}

export interface ReloadWorkflowDialogParams {
    modelName: string;
    workflowName: string;
}

export class WorkflowEditorDialog {
    private static readonly WITH_REASSIGN =
        "Wait for them to finish, or open each one and cancel it. Then try again.";
    private static readonly WITH_REASSIGN_ONE =
        "Wait for it to finish, or open it and cancel it. Then try again.";
    private static readonly WITHOUT_REASSIGN =
        "Wait for them to finish, or ask someone with Reassign and operate to cancel them. Then try again.";
    private static readonly WITHOUT_REASSIGN_ONE =
        "Wait for it to finish, or ask someone with Reassign and operate to cancel it. Then try again.";

    // QBZ-19: only Close remains; the body carries the count and what to do about it.
    public static blockedDelete(params: BlockedDeleteDialogParams): WorkflowEditorDialogVm {
        const single = params.count === 1;
        let count = `${params.count} reviews using “${params.workflowName}” are in progress.`;
        let advice = WorkflowEditorDialog.WITHOUT_REASSIGN;
        if (params.canReassign) {
            advice = WorkflowEditorDialog.WITH_REASSIGN;
        }
        if (single) {
            count = `1 review using “${params.workflowName}” is in progress.`;
            advice = WorkflowEditorDialog.WITHOUT_REASSIGN_ONE;
            if (params.canReassign) {
                advice = WorkflowEditorDialog.WITH_REASSIGN_ONE;
            }
        }
        return {
            kind: "blockedDelete",
            testId: "blocked-delete-dialog",
            dismissible: true,
            icon: "block",
            title: "This workflow can't be deleted yet",
            body: `${count} ${advice}`,
            note: null,
            reviews: params.reviews,
            confirmLabel: null,
            cancelLabel: "Close",
            destructive: false,
            cancelDestructive: false,
            busy: false
        };
    }

    // D131: the draft is kept; reloading replaces it.
    public static conflict(params: ConflictDialogParams): WorkflowEditorDialogVm {
        const name = params.workflowName.trim() === "" ? "this workflow" : params.workflowName;
        return {
            kind: "conflict",
            testId: "conflict-dialog",
            dismissible: true,
            icon: "sync_problem",
            title: "Someone else changed this workflow",
            body: `${params.savedByName} saved a newer version of “${name}” while you were editing, so your changes were not saved. Reload to get the latest version. Reloading discards your unsaved changes.`,
            note: null,
            reviews: [],
            confirmLabel: "Reload workflow",
            cancelLabel: "Keep editing",
            destructive: false,
            cancelDestructive: false,
            busy: false
        };
    }

    // The step is only removed from the draft; the workflow changes when it is saved.
    public static deleteStep(stepTitle: string): WorkflowEditorDialogVm {
        const title = stepTitle.trim() === "" ? "Untitled step" : stepTitle;
        return {
            kind: "deleteStep",
            testId: "delete-step-dialog",
            dismissible: true,
            icon: "delete",
            title: "Delete step?",
            body: `“${title}” is removed from this workflow when you save. Reviews already running are not affected.`,
            note: null,
            reviews: [],
            confirmLabel: "Delete step",
            cancelLabel: "Cancel",
            destructive: true,
            cancelDestructive: false,
            busy: false
        };
    }

    // QBZ-19.
    public static deleteWorkflow(params: DeleteWorkflowDialogParams): WorkflowEditorDialogVm {
        return {
            kind: "deleteWorkflow",
            testId: "delete-workflow-dialog",
            dismissible: true,
            icon: "delete",
            title: "Delete workflow?",
            body: `“${params.workflowName}” will be removed from ${params.modelName}. New revisions can then be published without a review. Finished reviews keep their history.`,
            note: null,
            reviews: [],
            confirmLabel: "Delete workflow",
            cancelLabel: "Cancel",
            destructive: true,
            cancelDestructive: false,
            busy: false
        };
    }

    // QBZ-94 (supersedes D123's text): the primary button saves as new, the secondary discards.
    public static deleted(params: DeletedDialogParams): WorkflowEditorDialogVm {
        const name = params.workflowName.trim() === "" ? "this workflow" : params.workflowName;
        return {
            kind: "deleted",
            testId: "deleted-dialog",
            dismissible: false,
            icon: "delete_forever",
            title: "This workflow was deleted",
            body: `“${name}” was deleted while you were editing, so your changes were not saved. Save them as a new workflow for ${params.modelName}, or discard them.`,
            note: null,
            reviews: [],
            confirmLabel: "Save as new workflow",
            cancelLabel: "Discard changes",
            destructive: false,
            cancelDestructive: true,
            busy: false
        };
    }

    // R279, QBZ-17: shown when the admin leaves a dirty workflow through the model list.
    public static discardChanges(workflowName: string): WorkflowEditorDialogVm {
        const name = workflowName.trim() === "" ? "this workflow" : workflowName;
        return {
            kind: "discardChanges",
            testId: "discard-changes-dialog",
            dismissible: true,
            icon: "warning",
            title: "Discard unsaved changes?",
            body: `You have unsaved changes to “${name}”. If you leave this workflow now, they are lost.`,
            note: null,
            reviews: [],
            confirmLabel: "Discard changes",
            cancelLabel: "Keep editing",
            destructive: true,
            cancelDestructive: false,
            busy: false
        };
    }

    // QBZ-18: opened by the duplicate banner's Reload.
    public static reloadWorkflow(params: ReloadWorkflowDialogParams): WorkflowEditorDialogVm {
        return {
            kind: "reloadWorkflow",
            testId: "reload-workflow-dialog",
            dismissible: true,
            icon: "refresh",
            title: "Reload workflow?",
            body: `Your unsaved draft for ${params.modelName} is lost, and the existing workflow “${params.workflowName}” opens.`,
            note: null,
            reviews: [],
            confirmLabel: "Reload",
            cancelLabel: "Keep editing",
            destructive: true,
            cancelDestructive: false,
            busy: false
        };
    }
}
