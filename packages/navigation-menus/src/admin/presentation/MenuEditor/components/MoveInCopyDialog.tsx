import React from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Checkbox } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { MoveInCopyDialogState } from "~/admin/presentation/MenuEditor/abstractions.js";
import { MoveInCopyDialogText } from "~/admin/presentation/MenuEditor/MoveInCopyDialogText.js";

const DONT_ASK_TEXT = "Don't ask again in this menu";
const MOVE_TEXT = "Move anyway";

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
                title={MoveInCopyDialogText.title(dialog.sourceLanguageLabel)}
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
                <Text as={"div"}>{MoveInCopyDialogText.body(dialog.sourceLanguageLabel)}</Text>
                <Checkbox
                    label={DONT_ASK_TEXT}
                    checked={dontAskAgain}
                    onChange={(checked: boolean) => setDontAskAgain(checked)}
                />
            </Dialog>
        );
    }
);
