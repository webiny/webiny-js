import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { ChangeTypeDialogState } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";

const CHANGE_TYPE_TEXT = "Change type";

export interface ChangeTypeDialogProps {
    presenter: MenuEditorPresenter.Interface;
    dialog: ChangeTypeDialogState;
}

export const ChangeTypeDialog = createReactiveComponent(
    ({ presenter, dialog }: ChangeTypeDialogProps) => {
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
    }
);
