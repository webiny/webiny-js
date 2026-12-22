import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { ReactComponent as ErrorIcon } from "@webiny/icons/error.svg";

export interface SettingsRemoveDialogVm {
    title: string;
    body: string;
    alert: string | null;
    removing: boolean;
}

export interface ISettingsRemoveDialogPresenter {
    readonly vm: SettingsRemoveDialogVm;
    confirm(): Promise<void>;
    cancel(): void;
}

export interface SettingsRemoveDialogProps {
    presenter: ISettingsRemoveDialogPresenter;
    testId: string;
    alertTestId: string;
}

export const SettingsRemoveDialog = createReactiveComponent(function SettingsRemoveDialog(
    props: SettingsRemoveDialogProps
) {
    const { presenter, testId, alertTestId } = props;
    const vm = presenter.vm;

    let alert: React.ReactNode = null;
    if (vm.alert !== null) {
        alert = (
            <Alert
                type="danger"
                variant="subtle"
                icon={<ErrorIcon data-icon="error" />}
                data-testid={alertTestId}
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
            <div data-testid={testId} className="flex flex-col gap-md">
                {alert}
                <Text size="md">{vm.body}</Text>
            </div>
        </Dialog>
    );
});
