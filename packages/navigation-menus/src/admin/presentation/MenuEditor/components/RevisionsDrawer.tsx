import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Drawer } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { RevisionItem } from "./RevisionItem.js";

const DRAWER_TITLE = "Revisions";
const CONFIRM_BODY = "This can't be undone.";
const CONFIRM_ACTION = "Delete revision";

interface DrawerProps {
    presenter: MenuEditorPresenter.Interface;
}

export const RevisionsDrawer = createReactiveComponent(({ presenter }: DrawerProps) => {
    const { vm } = presenter.revisions;
    const { deleteConfirm } = vm;

    const confirmDelete = async (revisionId: string) => {
        presenter.revisions.closeDeleteConfirm();
        await presenter.deleteRevision(revisionId);
    };

    return (
        <>
            <Drawer
                open={vm.open}
                onOpenChange={open => {
                    if (!open) {
                        presenter.revisions.hide();
                    }
                }}
                title={DRAWER_TITLE}
            >
                {vm.error ? <Alert type={"danger"}>{vm.error}</Alert> : null}
                {vm.loading ? (
                    <Loader />
                ) : (
                    <List>
                        {vm.rows.map(row => (
                            <RevisionItem
                                key={row.id}
                                presenter={presenter}
                                row={row}
                                onDelete={row => presenter.revisions.askDelete(row)}
                            />
                        ))}
                    </List>
                )}
            </Drawer>
            {deleteConfirm ? (
                <Dialog
                    open={true}
                    onOpenChange={open => {
                        if (!open) {
                            presenter.revisions.closeDeleteConfirm();
                        }
                    }}
                    title={deleteConfirm.title}
                    actions={
                        <>
                            <Dialog.CancelAction />
                            <Button
                                variant={"destructive"}
                                text={CONFIRM_ACTION}
                                onClick={() => void confirmDelete(deleteConfirm.revisionId)}
                            />
                        </>
                    }
                >
                    <Text as={"div"}>{CONFIRM_BODY}</Text>
                </Dialog>
            ) : null}
        </>
    );
});
