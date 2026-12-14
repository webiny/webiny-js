import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { DeleteMenuPresenter } from "../DeleteMenu/abstractions.js";
import type { MenuDeleteBlockedState } from "../DeleteMenu/abstractions.js";
import { OptionalDisabledReason } from "../../components/OptionalDisabledReason.js";

/** The footer hint; also the disabled "Delete menu" reason. */
const BLOCKED_HINT = "Delete stays off until no copies are left.";

export interface DeleteMenuBlockedDialogProps {
    presenter: DeleteMenuPresenter.Interface;
    dialog: MenuDeleteBlockedState;
    /** The host's Detach of a copy line: the list's or the editor's detach presenter. */
    onDetach(menuId: string): void;
}

/**
 * An original with copies can't be deleted: each copy has its
 * language name, Detach and Delete; "Delete menu" stays off until none is
 * left.
 */
export const DeleteMenuBlockedDialog = createReactiveComponent(
    ({ presenter, dialog, onDetach }: DeleteMenuBlockedDialogProps) => {
        const deleteMenu = (
            <Button
                variant={"primary"}
                text={"Delete menu"}
                disabled={!dialog.canDeleteMenu}
                onClick={() => presenter.requestRootDelete()}
            />
        );
        const deleteMenuReason = dialog.canDeleteMenu ? null : BLOCKED_HINT;
        let title = `${dialog.title} can't be deleted yet`;
        let text = `${dialog.title} is the original of ${dialog.copies.length} language copies. Delete each copy, or detach it to keep it as its own menu. Then delete ${dialog.title}.`;
        if (dialog.copies.length === 1) {
            text = `${dialog.title} is the original of 1 language copy. Delete it, or detach it to keep it as its own menu. Then delete ${dialog.title}.`;
        }
        if (dialog.canDeleteMenu) {
            title = `${dialog.title} has no copies left`;
            text = `Every language copy is deleted or detached. You can delete ${dialog.title} now.`;
        }

        return (
            <Dialog
                open={true}
                onOpenChange={open => {
                    if (!open) {
                        presenter.closeDeleteDialog();
                    }
                }}
                title={title}
                info={dialog.canDeleteMenu ? undefined : BLOCKED_HINT}
                actions={
                    <>
                        <Dialog.CancelAction text={"Close"} />
                        <OptionalDisabledReason reason={deleteMenuReason}>
                            {deleteMenu}
                        </OptionalDisabledReason>
                    </>
                }
            >
                <Text as={"div"}>{text}</Text>
                <List>
                    {dialog.copies.map(copy => (
                        <List.Item
                            key={copy.menuId}
                            // A copy the host didn't load has no language label: its menu id instead.
                            title={copy.languageLabel || copy.title}
                            actions={
                                <>
                                    <OptionalDisabledReason reason={copy.detachDisabledReason}>
                                        <Button
                                            variant={"secondary"}
                                            text={"Detach"}
                                            disabled={!copy.canDetach}
                                            onClick={() => onDetach(copy.menuId)}
                                        />
                                    </OptionalDisabledReason>
                                    <OptionalDisabledReason reason={copy.deleteDisabledReason}>
                                        <Button
                                            variant={"secondary"}
                                            text={"Delete"}
                                            disabled={!copy.canDelete}
                                            onClick={() => presenter.requestCopyDelete(copy.menuId)}
                                        />
                                    </OptionalDisabledReason>
                                </>
                            }
                        />
                    ))}
                </List>
            </Dialog>
        );
    }
);
