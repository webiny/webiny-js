import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { DeleteMenuPresenter } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import type { MenuDeleteBlockedState } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import type { MenuDeleteDialogTextsVm } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import { OptionalDisabledReason } from "~/admin/presentation/components/OptionalDisabledReason.js";

export interface DeleteMenuBlockedDialogProps {
    presenter: DeleteMenuPresenter.Interface;
    dialog: MenuDeleteBlockedState;
    texts: MenuDeleteDialogTextsVm;
    /** The host's Detach of a copy line: the list's or the editor's detach presenter. */
    onDetach(menuId: string): void;
}

/**
 * An original with copies can't be deleted: each copy has its
 * language name, Detach and Delete; "Delete menu" stays off until none is
 * left.
 */
export const DeleteMenuBlockedDialog = createReactiveComponent(
    ({ presenter, dialog, texts, onDetach }: DeleteMenuBlockedDialogProps) => {
        const deleteMenu = (
            <Button
                variant={"primary"}
                text={"Delete menu"}
                disabled={!dialog.canDeleteMenu}
                onClick={() => presenter.requestRootDelete()}
            />
        );

        return (
            <Dialog
                open={true}
                onOpenChange={open => {
                    if (!open) {
                        presenter.closeDeleteDialog();
                    }
                }}
                title={texts.title}
                info={texts.hint ?? undefined}
                actions={
                    <>
                        <Dialog.CancelAction text={"Close"} />
                        <OptionalDisabledReason reason={texts.hint}>
                            {deleteMenu}
                        </OptionalDisabledReason>
                    </>
                }
            >
                <Text as={"div"}>{texts.text}</Text>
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
