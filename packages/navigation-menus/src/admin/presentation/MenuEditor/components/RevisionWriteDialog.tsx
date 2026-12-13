import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button, Dialog, Text } from "@webiny/admin-ui";
import type { IMenuEditorPresenter, RevisionWriteDialogState } from "../abstractions.js";

export interface RevisionWriteDialogProps {
    presenter: IMenuEditorPresenter;
    dialog: RevisionWriteDialogState;
}

/** Confirms an unpublish or a rollback; Cancel writes nothing (Decision 17). */
export const RevisionWriteDialog = createReactiveComponent(function RevisionWriteDialog({
    presenter,
    dialog
}: RevisionWriteDialogProps) {
    return (
        <Dialog
            open={true}
            onOpenChange={open => {
                if (!open) {
                    presenter.cancelDialog();
                }
            }}
            title={dialog.title}
            actions={
                <>
                    <Dialog.CancelAction />
                    <Button
                        variant={"primary"}
                        text={dialog.confirmLabel}
                        onClick={() => void presenter.confirmRevisionWrite()}
                    />
                </>
            }
        >
            <Text as={"div"}>{dialog.body}</Text>
        </Dialog>
    );
});
