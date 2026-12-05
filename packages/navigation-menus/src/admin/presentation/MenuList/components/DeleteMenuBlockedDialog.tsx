import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Dialog, List, Text } from "@webiny/admin-ui";
import type { IMenuListPresenter, MenuDeleteBlockedState } from "../abstractions.js";
import { DisabledWithReason } from "./DisabledWithReason.js";

/** The Lifecycle artboard's footer hint; also the disabled "Delete menu" reason. */
const BLOCKED_HINT = "Delete stays off until no copies are left.";

/** "1 language copy" is a placeholder until the designer confirms the singular. */
const copiesText = (count: number): string =>
    count === 1 ? "1 language copy" : `${count} language copies`;

export interface DeleteMenuBlockedDialogProps {
    presenter: IMenuListPresenter;
    dialog: MenuDeleteBlockedState;
}

/**
 * An original with copies can't be deleted (Decision 11, Lifecycle artboard): its copies and
 * "Delete menu" disabled. Per-copy Detach / Delete in this dialog arrive in 7e.
 */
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
                        <Dialog.CancelAction text={"Close"} />
                        <DisabledWithReason reason={BLOCKED_HINT}>
                            <Button variant={"primary"} text={"Delete menu"} disabled={true} />
                        </DisabledWithReason>
                    </>
                }
            >
                <Text as={"div"}>
                    {`It's the original of ${copiesText(dialog.copies.length)}. Delete each copy, or detach it to keep it as its own menu. Then delete ${dialog.title}.`}
                </Text>
                <List>
                    {dialog.copies.map(copy => (
                        <List.Item
                            key={copy.menuId}
                            title={copy.title}
                            // A copy the list didn't load has no language label: its menu id instead.
                            description={copy.languageLabel || copy.menuId}
                        />
                    ))}
                </List>
            </Dialog>
        );
    }
);
