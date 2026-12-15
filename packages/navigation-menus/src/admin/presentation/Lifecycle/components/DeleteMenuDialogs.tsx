import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { DeleteMenuPresenter } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import { DeleteMenuDialog } from "./DeleteMenuDialog.js";
import { DeleteMenuBlockedDialog } from "./DeleteMenuBlockedDialog.js";

export interface DeleteMenuDialogsProps {
    presenter: DeleteMenuPresenter.Interface;
    /** The host's Detach of a copy line in the blocked dialog. */
    onDetach(menuId: string): void;
}

export const DeleteMenuDialogs = createReactiveComponent(
    ({ presenter, onDetach }: DeleteMenuDialogsProps) => {
        const dialog = presenter.vm.dialog;
        const texts = presenter.vm.dialogTexts;
        if (!dialog || !texts) {
            return null;
        }
        if (dialog.kind === "blocked") {
            return (
                <DeleteMenuBlockedDialog
                    presenter={presenter}
                    dialog={dialog}
                    texts={texts}
                    onDetach={onDetach}
                />
            );
        }
        return <DeleteMenuDialog presenter={presenter} dialog={dialog} texts={texts} />;
    }
);
