import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Code } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { DeleteMenuPresenter } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import type { MenuDeleteConfirmState } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import type { MenuDeleteDialogTextsVm } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";

export interface DeleteMenuDialogProps {
    presenter: DeleteMenuPresenter.Interface;
    dialog: MenuDeleteConfirmState;
    texts: MenuDeleteDialogTextsVm;
}

export const DeleteMenuDialog = createReactiveComponent(
    ({ presenter, dialog, texts }: DeleteMenuDialogProps) => (
        <Dialog
            open={true}
            onOpenChange={open => {
                if (!open) {
                    presenter.closeDeleteDialog();
                }
            }}
            title={texts.title}
            loading={dialog.deleting}
            actions={
                <>
                    <Dialog.CancelAction disabled={dialog.deleting} />
                    <Button
                        variant={"destructive"}
                        text={"Delete menu"}
                        disabled={dialog.deleting}
                        onClick={() => void presenter.confirmDelete()}
                    />
                </>
            }
        >
            <Text as={"div"}>
                {
                    "This permanently deletes the menu and all its revisions. If it's published, it's removed from the website, and anything that loads "
                }
                <Code>{dialog.slug}</Code>
                {" gets no menu. This can't be undone."}
            </Text>
            {dialog.error ? (
                <Alert type={"danger"} variant={"subtle"}>
                    {dialog.error}
                </Alert>
            ) : null}
        </Dialog>
    )
);
