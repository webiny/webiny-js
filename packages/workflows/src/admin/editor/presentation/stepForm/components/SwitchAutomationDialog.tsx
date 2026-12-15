import React from "react";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { SwitchAutomationConfirmationVm } from "../AutomationStepForm.js";

export interface SwitchAutomationDialogProps {
    confirmation: SwitchAutomationConfirmationVm;
    onConfirm: () => void;
    onCancel: () => void;
}

export const SwitchAutomationDialog = createReactiveComponent(function SwitchAutomationDialog(
    props: SwitchAutomationDialogProps
) {
    const { confirmation, onConfirm, onCancel } = props;

    return (
        <Dialog
            open
            onOpenChange={open => {
                if (!open) {
                    onCancel();
                }
            }}
            title={confirmation.title}
            actions={
                <>
                    <Button
                        variant={"tertiary"}
                        text={confirmation.cancelLabel}
                        onClick={onCancel}
                    />
                    <Dialog.ConfirmAction text={confirmation.confirmLabel} onClick={onConfirm} />
                </>
            }
        >
            <p>{confirmation.body}</p>
        </Dialog>
    );
});
