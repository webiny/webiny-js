import React from "react";
import type { WorkflowEditorDialogVm } from "~/admin/editor/presentation/editor/abstractions.js";
import { BlockedDeleteDialog } from "./BlockedDeleteDialog.js";
import { EditorConfirmDialog } from "./EditorConfirmDialog.js";

export interface WorkflowEditorDialogsProps {
    dialog: WorkflowEditorDialogVm | null;
    onConfirm(): void;
    onCancel(): void;
}

// Mounts the dialog of the presenter's `vm.dialog`, or nothing.
export const WorkflowEditorDialogs = ({
    dialog,
    onConfirm,
    onCancel
}: WorkflowEditorDialogsProps) => {
    if (dialog === null) {
        return null;
    }

    if (dialog.kind === "blockedDelete") {
        return <BlockedDeleteDialog dialog={dialog} onConfirm={onConfirm} onCancel={onCancel} />;
    }

    return <EditorConfirmDialog dialog={dialog} onConfirm={onConfirm} onCancel={onCancel} />;
};
