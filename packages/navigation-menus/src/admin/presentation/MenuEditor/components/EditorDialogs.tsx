import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { BuildDetailsDialog } from "./BuildDetailsDialog.js";
import { EditorDialogView } from "./EditorDialogView.js";

export interface EditorDialogsProps {
    presenter: MenuEditorPresenter.Interface;
}

export const EditorDialogs = createReactiveComponent(({ presenter }: EditorDialogsProps) => {
    const { dialog } = presenter.vm;
    return (
        <>
            {dialog ? <EditorDialogView presenter={presenter} dialog={dialog} /> : null}
            {presenter.build.vm.detailsOpen ? <BuildDetailsDialog presenter={presenter} /> : null}
        </>
    );
});
