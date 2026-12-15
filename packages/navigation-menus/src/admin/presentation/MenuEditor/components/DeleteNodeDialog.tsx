import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { DeleteNodeDialogState } from "../abstractions.js";
import type { MenuEditorPresenter } from "../abstractions.js";

const DELETE_TEXT = "Delete";

const titleText = (title: string): string => `Delete ${title}?`;

const bodyText = (descendants: number): string =>
    `It has ${descendants} nodes under it. They are deleted too.`;

export interface DeleteNodeDialogProps {
    presenter: MenuEditorPresenter.Interface;
    dialog: DeleteNodeDialogState;
}

export const DeleteNodeDialog = createReactiveComponent(
    ({ presenter, dialog }: DeleteNodeDialogProps) => {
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
    }
);
