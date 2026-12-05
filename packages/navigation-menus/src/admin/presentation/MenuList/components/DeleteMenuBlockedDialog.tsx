import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Dialog, Text, Tooltip } from "@webiny/admin-ui";
import type { IMenuListPresenter, MenuDeleteBlockedState } from "../abstractions.js";

/*
 * Placeholders until the Lifecycle artboard's body and footer hint are available (design-ask).
 * Per-copy Detach / Delete in this dialog arrive in 7e.
 */
const BLOCKED_BODY = "It has language copies. Delete them first, then delete the menu.";
const BLOCKED_HINT = "Delete each copy from its row menu in the list.";
const BLOCKED_REASON = "Delete its language copies first.";

export interface DeleteMenuBlockedDialogProps {
    presenter: IMenuListPresenter;
    dialog: MenuDeleteBlockedState;
}

/** An original with copies can't be deleted (Decision 11): its copies, "Delete menu" disabled. */
export const DeleteMenuBlockedDialog = observer(
    ({ presenter, dialog }: DeleteMenuBlockedDialogProps) => {
        return (
            <Dialog
                open={true}
                onOpenChange={open => {
                    if (!open) {
                        presenter.closeDeleteDialog();
                    }
                }}
                title={`${dialog.title} can't be deleted yet`}
                info={BLOCKED_HINT}
                actions={
                    <>
                        <Dialog.CancelAction />
                        <Tooltip
                            content={BLOCKED_REASON}
                            trigger={
                                <Button
                                    variant={"destructive"}
                                    text={"Delete menu"}
                                    disabled={true}
                                />
                            }
                        />
                    </>
                }
            >
                <Text as={"div"}>{BLOCKED_BODY}</Text>
                <ul>
                    {dialog.copies.map(copy => {
                        // A copy the list didn't load has no language label: its menu id instead.
                        const label = copy.languageLabel || copy.menuId;
                        return (
                            <li key={copy.menuId}>
                                <Text>
                                    {label === copy.title ? label : `${copy.title} · ${label}`}
                                </Text>
                            </li>
                        );
                    })}
                </ul>
            </Dialog>
        );
    }
);
