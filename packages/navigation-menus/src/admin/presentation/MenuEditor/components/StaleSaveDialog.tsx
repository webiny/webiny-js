import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { StaleDialogState } from "~/admin/presentation/MenuEditor/abstractions.js";
import { TextWithTimeView } from "./TextWithTimeView.js";

const UNSAVED_TEXT = "Unsaved";
const CANCEL_TEXT = "Cancel";
const COPY_TEXT = "Copy my edits";
const RELOAD_TEXT = "Reload menu";

export interface StaleSaveDialogProps {
    presenter: MenuEditorPresenter.Interface;
    dialog: StaleDialogState;
}

/**
 * A save or publish refused as stale. With unsaved edits it cannot be dismissed:
 * Escape, the overlay and a close button do nothing, so the edits stay listed until "Reload menu".
 * Without edits it is dismissible: Cancel, Escape and the close button close it.
 */
export const StaleSaveDialog = createReactiveComponent(
    ({ presenter, dialog }: StaleSaveDialogProps) => {
        const hasEdits = dialog.edits.length > 0;

        return (
            <Dialog
                open={true}
                size={"lg"}
                dismissible={!hasEdits}
                showCloseButton={!hasEdits}
                onOpenChange={open => {
                    if (!open && !hasEdits) {
                        presenter.closeStaleDialog();
                    }
                }}
                title={dialog.text.title}
                description={<TextWithTimeView value={dialog.text.description} />}
                actions={
                    <>
                        {hasEdits ? (
                            <Button
                                variant={"secondary"}
                                text={COPY_TEXT}
                                onClick={() => void presenter.copyUnsavedEdits()}
                            />
                        ) : (
                            <Button
                                variant={"secondary"}
                                text={CANCEL_TEXT}
                                onClick={() => presenter.closeStaleDialog()}
                            />
                        )}
                        <Button
                            variant={"primary"}
                            text={RELOAD_TEXT}
                            onClick={() => void presenter.reload()}
                        />
                    </>
                }
            >
                {hasEdits ? (
                    <List>
                        {dialog.edits.map((edit, index) => (
                            <List.Item
                                key={`${edit.nodeId}-${index}`}
                                title={edit.title}
                                description={edit.description}
                                actions={<Tag variant={"warning-light"} content={UNSAVED_TEXT} />}
                            />
                        ))}
                    </List>
                ) : null}
            </Dialog>
        );
    }
);
