import React from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Checkbox } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "../abstractions.js";
import type { MoveInCopyDialogState } from "../abstractions.js";

const DONT_ASK_TEXT = "Don't ask again in this menu";
const MOVE_TEXT = "Move anyway";

const titleText = (source: string): string => `Move a node from ${source}?`;

const bodyText = (source: string): string =>
    `This node came from the ${source} original. The next sync puts it back where ${source} has it. Nodes you added in this copy keep their place.`;

export interface MoveInCopyDialogProps {
    presenter: MenuEditorPresenter.Interface;
    dialog: MoveInCopyDialogState;
}

export const MoveInCopyDialog = createReactiveComponent(
    ({ presenter, dialog }: MoveInCopyDialogProps) => {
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
                <Text as={"div"}>{bodyText(dialog.sourceLanguageLabel)}</Text>
                <Checkbox
                    label={DONT_ASK_TEXT}
                    checked={dontAskAgain}
                    onChange={(checked: boolean) => setDontAskAgain(checked)}
                />
            </Dialog>
        );
    }
);
