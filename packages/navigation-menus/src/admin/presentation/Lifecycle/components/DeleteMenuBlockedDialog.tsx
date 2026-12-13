import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Dialog, List, Text } from "@webiny/admin-ui";
import type { DeleteMenuPresenter } from "../DeleteMenu/abstractions.js";
import type { MenuDeleteBlockedState } from "../DeleteMenu/abstractions.js";
import { OptionalDisabledReason } from "../../components/OptionalDisabledReason.js";

/** The Lifecycle artboard's footer hint; also the disabled "Delete menu" reason. */
const BLOCKED_HINT = "Delete stays off until no copies are left.";

export interface DeleteMenuBlockedDialogProps {
    presenter: DeleteMenuPresenter.Interface;
    dialog: MenuDeleteBlockedState;
    /** The host's Detach of a copy line: the list's or the editor's detach presenter. */
    onDetach(menuId: string): void;
}

/**
 * An original with copies can't be deleted (Decision 11, Lifecycle artboard): each copy has its
 * language, status line, Detach and Delete (Decision 12); "Delete menu" stays off until none is
 * left.
 */
export const DeleteMenuBlockedDialog = observer(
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
            // Placeholder wording until the designer gives the zero-copies state.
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
                            description={copy.statusLine}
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
