import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { IdentifierField } from "../../IdentifierCheck/components/IdentifierField.js";
import type { DetachCopyPresenter } from "../DetachCopy/abstractions.js";

export interface DetachCopyDialogProps {
    presenter: DetachCopyPresenter.Interface;
}

export const DetachCopyDialog = createReactiveComponent(({ presenter }: DetachCopyDialogProps) => {
    const { vm } = presenter;
    let alert = vm.error;
    if (alert === null && vm.identifierState.kind === "error") {
        alert = vm.identifierState.message;
    }

    return (
        <Dialog
            open={vm.open}
            onOpenChange={open => {
                if (!open) {
                    presenter.close();
                }
            }}
            size={"md"}
            title={vm.title}
            description={vm.body}
            loading={vm.detaching}
            actions={
                <>
                    <Dialog.CancelAction disabled={vm.detaching} />
                    <Button
                        variant={"primary"}
                        text={"Detach"}
                        disabled={!vm.canSubmit}
                        onClick={() => void presenter.submit()}
                    />
                </>
            }
        >
            <IdentifierField
                label={"New identifier"}
                value={vm.identifier}
                state={vm.identifierState}
                disabled={vm.detaching}
                onChange={value => presenter.setIdentifier(value)}
                onEnter={() => void presenter.submit()}
            />
            {alert ? (
                <Alert type={"danger"} variant={"subtle"}>
                    {alert}
                </Alert>
            ) : null}
        </Dialog>
    );
});
