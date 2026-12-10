import React from "react";
import { observer } from "mobx-react-lite";
import { Alert, Button, Dialog } from "@webiny/admin-ui";
import { IdentifierField } from "../../IdentifierCheck/components/IdentifierField.js";
import type { IDetachCopyPresenter } from "../DetachCopy/abstractions.js";

export interface DetachCopyDialogProps {
    presenter: IDetachCopyPresenter;
}

/** Detach a language copy into its own menu (Decision 10). */
export const DetachCopyDialog = observer(({ presenter }: DetachCopyDialogProps) => {
    const { vm } = presenter;
    const alert =
        vm.error ?? (vm.identifierState.kind === "error" ? vm.identifierState.message : null);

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
