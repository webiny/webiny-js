import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { EditorDialog } from "../abstractions.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import { AddNodeDialog } from "./AddNodeDialog.js";
import { BuildDetailsDialog } from "./BuildDetailsDialog.js";
import { ChangeTypeDialog } from "./ChangeTypeDialog.js";
import { DeleteNodeDialog } from "./DeleteNodeDialog.js";
import { MoveInCopyDialog } from "./MoveInCopyDialog.js";
import { RevisionWriteDialog } from "./RevisionWriteDialog.js";
import { StaleSaveDialog } from "./StaleSaveDialog.js";

export interface EditorDialogsProps {
    presenter: MenuEditorPresenter.Interface;
}

interface EditorDialogViewProps {
    presenter: MenuEditorPresenter.Interface;
    dialog: EditorDialog;
}

const EditorDialogView = ({ presenter, dialog }: EditorDialogViewProps) => {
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

/** The editor's dialogs, rendered from `vm.dialog` and the build details' open state. */
export const EditorDialogs = createReactiveComponent(({ presenter }: EditorDialogsProps) => {
    const { dialog } = presenter.vm;
    return (
        <>
            {dialog ? <EditorDialogView presenter={presenter} dialog={dialog} /> : null}
            {presenter.build.vm.detailsOpen ? <BuildDetailsDialog presenter={presenter} /> : null}
        </>
    );
});
