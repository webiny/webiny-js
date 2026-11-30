import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { ReactComponent as ErrorIcon } from "@webiny/icons/error.svg";
import type { RemoveForcePublishDialogPresenter } from "../abstractions.js";

export interface RemoveForcePublishDialogProps {
    presenter: RemoveForcePublishDialogPresenter.Interface;
}

/*
 * The Remove dialog: the body, the alert after a failure (the row stays), Cancel and the
 * destructive Remove. Nothing closes while removing.
 */
export const RemoveForcePublishDialog = createReactiveComponent(function RemoveForcePublishDialog(
    props: RemoveForcePublishDialogProps
) {
    const { presenter } = props;
    const vm = presenter.vm;

    let alert: React.ReactNode = null;
    if (vm.alert !== null) {
        alert = (
            <Alert
                type="danger"
                variant="subtle"
                icon={<ErrorIcon data-icon="error" />}
                data-testid="remove-force-publish-alert"
            >
                <div>{vm.alert}</div>
            </Alert>
        );
    }

    const actions = (
        <>
            <Button
                variant="tertiary"
                text="Cancel"
                disabled={vm.removing}
                onClick={() => presenter.cancel()}
            />
            <Button
                variant="destructive"
                text="Remove"
                disabled={vm.removing}
                onClick={() => presenter.confirm()}
            />
        </>
    );

    return (
        <Dialog
            open={true}
            onOpenChange={open => {
                if (!open) {
                    presenter.cancel();
                }
            }}
            title={vm.title}
            dismissible={!vm.removing}
            actions={actions}
        >
            <div data-testid="remove-force-publish-dialog" className="flex flex-col gap-md">
                {alert}
                <Text size="md">{vm.body}</Text>
            </div>
        </Dialog>
    );
});
