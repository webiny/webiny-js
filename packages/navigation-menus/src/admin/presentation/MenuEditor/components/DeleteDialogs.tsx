import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { DeleteMenuDialogs } from "../../Lifecycle/components/DeleteMenuDialogs.js";
import type { IMenuEditorPresenter } from "../abstractions.js";

export interface DeleteDialogsProps {
    presenter: IMenuEditorPresenter;
}

/** The menu actions' delete dialogs; the blocked dialog steps aside while Detach is open. */
export const DeleteDialogs = createReactiveComponent(function DeleteDialogs({
    presenter
}: DeleteDialogsProps) {
    if (presenter.detach.vm.open) {
        return null;
    }
    return (
        <DeleteMenuDialogs
            presenter={presenter.delete}
            onDetach={menuId => presenter.openDetach(menuId)}
        />
    );
});
