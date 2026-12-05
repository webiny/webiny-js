import React from "react";
import { observer } from "mobx-react-lite";
import { Button, Dialog, List, Tag } from "@webiny/admin-ui";
import type { IMenuEditorPresenter, StaleDialogState } from "../abstractions.js";
import { TextWithTimeView } from "./TextWithTimeView.js";

// Decision 7.
const UNSAVED_TEXT = "Unsaved";
const COPY_TEXT = "Copy my edits";
const RELOAD_TEXT = "Reload menu";

export interface StaleSaveDialogProps {
    presenter: IMenuEditorPresenter;
    dialog: StaleDialogState;
}

/**
 * A save or publish refused as stale (Decision 7). It cannot be dismissed: Escape, the overlay and a
 * close button do nothing, so the unsaved edits stay listed until "Reload menu".
 */
export const StaleSaveDialog = observer(({ presenter, dialog }: StaleSaveDialogProps) => {
    const hasEdits = dialog.edits.length > 0;

    return (
        <Dialog
            open={true}
            size={"lg"}
            dismissible={false}
            showCloseButton={false}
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
                    ) : null}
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
});
