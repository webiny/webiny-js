import React from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Drawer } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "../abstractions.js";
import type { RevisionRow } from "../Revisions/abstractions.js";
import { RevisionItem } from "./RevisionItem.js";

const DRAWER_TITLE = "Revisions";
const CONFIRM_BODY = "This can't be undone.";
const CONFIRM_ACTION = "Delete revision";

const confirmTitle = (version: number): string => `Delete revision ${version}?`;

interface DrawerProps {
    presenter: MenuEditorPresenter.Interface;
}

export const RevisionsDrawer = createReactiveComponent(({ presenter }: DrawerProps) => {
    const [pending, setPending] = useState<RevisionRow | null>(null);
    const { vm } = presenter.revisions;

    const confirmDelete = async (row: RevisionRow) => {
        setPending(null);
        await presenter.deleteRevision(row.id);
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
                                onDelete={setPending}
                            />
                        ))}
                    </List>
                )}
            </Drawer>
            {pending ? (
                <Dialog
                    open={true}
                    onOpenChange={open => {
                        if (!open) {
                            setPending(null);
                        }
                    }}
                    title={confirmTitle(pending.version)}
                    actions={
                        <>
                            <Dialog.CancelAction />
                            <Button
                                variant={"destructive"}
                                text={CONFIRM_ACTION}
                                onClick={() => void confirmDelete(pending)}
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
