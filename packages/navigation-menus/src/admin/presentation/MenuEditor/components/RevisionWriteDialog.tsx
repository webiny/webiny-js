import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { RevisionWriteDialogState } from "~/admin/presentation/MenuEditor/abstractions.js";

export interface RevisionWriteDialogProps {
    presenter: MenuEditorPresenter.Interface;
    dialog: RevisionWriteDialogState;
}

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
