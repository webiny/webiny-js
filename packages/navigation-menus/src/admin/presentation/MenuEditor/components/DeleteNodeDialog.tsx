import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Dialog, Text } from "@webiny/admin-ui";
import type { DeleteNodeDialogState, IMenuEditorPresenter } from "../abstractions.js";

// Decision 19 (placeholders).
const DELETE_TEXT = "Delete";

const titleText = (title: string): string => `Delete ${title}?`;

const bodyText = (descendants: number): string =>
    `It has ${descendants} nodes under it. They are deleted too.`;

export interface DeleteNodeDialogProps {
    presenter: IMenuEditorPresenter;
    dialog: DeleteNodeDialogState;
}

/** Confirms the delete of a node with children (Decision 19). */
export const DeleteNodeDialog = observer(({ presenter, dialog }: DeleteNodeDialogProps) => {
    return (
        <Dialog
            open={true}
            onOpenChange={open => {
                if (!open) {
                    presenter.cancelDialog();
                }
            }}
            title={titleText(dialog.title)}
            actions={
                <>
                    <Dialog.CancelAction />
                    <Button
                        variant={"destructive"}
                        text={DELETE_TEXT}
                        onClick={() => presenter.confirmDeleteNode()}
                    />
                </>
            }
        >
            <Text as={"div"}>{bodyText(dialog.descendants)}</Text>
        </Dialog>
    );
});
