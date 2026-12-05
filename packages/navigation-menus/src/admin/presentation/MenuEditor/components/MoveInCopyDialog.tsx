import React, { useState } from "react";
import { observer } from "mobx-react-lite";
import { Button, Checkbox, Dialog, Text } from "@webiny/admin-ui";
import type { IMenuEditorPresenter, MoveInCopyDialogState } from "../abstractions.js";

// Decision 10.
const DONT_ASK_TEXT = "Don't ask again in this menu";
const MOVE_TEXT = "Move anyway";

const titleText = (source: string): string => `Move a node from ${source}?`;

const bodyText = (title: string, source: string): string =>
    `${title} came from the ${source} original. The next sync puts it back where ${source} has it. Nodes you added in this copy keep their place.`;

export interface MoveInCopyDialogProps {
    presenter: IMenuEditorPresenter;
    dialog: MoveInCopyDialogState;
}

/** Asks before moving a synced node of a copy (Decision 10). */
export const MoveInCopyDialog = observer(({ presenter, dialog }: MoveInCopyDialogProps) => {
    const [dontAskAgain, setDontAskAgain] = useState(false);

    return (
        <Dialog
            open={true}
            onOpenChange={open => {
                if (!open) {
                    presenter.cancelDialog();
                }
            }}
            title={titleText(dialog.sourceLanguageLabel)}
            actions={
                <>
                    <Dialog.CancelAction />
                    <Button
                        variant={"primary"}
                        text={MOVE_TEXT}
                        onClick={() => presenter.confirmMoveInCopy(dontAskAgain)}
                    />
                </>
            }
        >
            <Text as={"div"}>{bodyText(dialog.title, dialog.sourceLanguageLabel)}</Text>
            <Checkbox
                label={DONT_ASK_TEXT}
                checked={dontAskAgain}
                onChange={(checked: boolean) => setDontAskAgain(checked)}
            />
        </Dialog>
    );
});
