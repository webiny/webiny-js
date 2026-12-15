import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { DeleteNodeDialogState } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { DeleteNodeDialogText } from "~/admin/presentation/MenuEditor/DeleteNodeDialogText.js";

const DELETE_TEXT = "Delete";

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
                title={DeleteNodeDialogText.title(dialog.title)}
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
                <Text as={"div"}>{DeleteNodeDialogText.body(dialog.descendants)}</Text>
            </Dialog>
        );
    }
);
