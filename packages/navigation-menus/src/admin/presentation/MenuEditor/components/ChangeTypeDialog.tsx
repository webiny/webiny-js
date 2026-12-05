import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Dialog, Text } from "@webiny/admin-ui";
import type { ChangeTypeDialogState, IMenuEditorPresenter } from "../abstractions.js";

// Decision 23 (placeholder).
const CHANGE_TYPE_TEXT = "Change type";

export interface ChangeTypeDialogProps {
    presenter: IMenuEditorPresenter;
    dialog: ChangeTypeDialogState;
}

/** Confirms a type change that clears the node's settings (Decision 23). */
export const ChangeTypeDialog = observer(({ presenter, dialog }: ChangeTypeDialogProps) => {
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
                        text={CHANGE_TYPE_TEXT}
                        onClick={() => presenter.confirmTypeChange()}
                    />
                </>
            }
        >
            <Text as={"div"}>{dialog.body}</Text>
        </Dialog>
    );
});
