import React from "react";
import type { EditorDialog } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { AddNodeDialog } from "./AddNodeDialog.js";
import { ChangeTypeDialog } from "./ChangeTypeDialog.js";
import { DeleteNodeDialog } from "./DeleteNodeDialog.js";
import { MoveInCopyDialog } from "./MoveInCopyDialog.js";
import { RevisionWriteDialog } from "./RevisionWriteDialog.js";
import { StaleSaveDialog } from "./StaleSaveDialog.js";

export interface EditorDialogViewProps {
    presenter: MenuEditorPresenter.Interface;
    dialog: EditorDialog;
}

export const EditorDialogView = ({ presenter, dialog }: EditorDialogViewProps) => {
    switch (dialog.kind) {
        case "addNode":
            return <AddNodeDialog presenter={presenter} dialog={dialog} />;
        case "stale":
            return <StaleSaveDialog presenter={presenter} dialog={dialog} />;
        case "deleteNode":
            return <DeleteNodeDialog presenter={presenter} dialog={dialog} />;
        case "moveInCopy":
            return <MoveInCopyDialog presenter={presenter} dialog={dialog} />;
        case "revisionWrite":
            return <RevisionWriteDialog presenter={presenter} dialog={dialog} />;
        case "changeType":
            return <ChangeTypeDialog presenter={presenter} dialog={dialog} />;
    }
};
