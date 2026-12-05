import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Dialog, Text } from "@webiny/admin-ui";
import type { IMenuEditorPresenter, ModeSwitchDialogState } from "../abstractions.js";

export interface ModeSwitchDialogProps {
    presenter: IMenuEditorPresenter;
    dialog: ModeSwitchDialogState;
}

/** Confirms an unpublish or rollback that switches a copy to Draft mode (Decision 12). */
export const ModeSwitchDialog = observer(({ presenter, dialog }: ModeSwitchDialogProps) => {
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
                        onClick={() => void presenter.confirmModeSwitch()}
                    />
                </>
            }
        >
            <Text as={"div"}>{dialog.body}</Text>
        </Dialog>
    );
});
