import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { FormComponentErrorMessage } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import type { SelectProps } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { ReactComponent as ErrorIcon } from "@webiny/icons/error.svg";
import { WorkflowPicker } from "~/components/picker/WorkflowPicker.js";
import type { ForcePublishDialogPresenter } from "../abstractions.js";

export interface ForcePublishDialogProps {
    presenter: ForcePublishDialogPresenter.Interface;
}

/*
 * The Add / Edit dialog of the Force publish page. It renders the presenter's view model only: the
 * alert, the user picker, the app select, the app's own targets editor, and the footer. Nothing
 * closes while saving.
 */
export const ForcePublishDialog = createReactiveComponent(function ForcePublishDialog(
    props: ForcePublishDialogProps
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
                data-testid="force-publish-dialog-alert"
            >
                <div>{vm.alert}</div>
            </Alert>
        );
    }

    let appValidation: SelectProps["validation"] = undefined;
    if (vm.app.error !== null) {
        appValidation = { isValid: false, message: vm.app.error };
    }

    // The targets editor belongs to the picked app; it shows its own error through the dialog.
    let targets: React.ReactNode = null;
    const Renderer = vm.targets.Renderer;
    if (Renderer !== null) {
        let targetsError: React.ReactNode = null;
        if (vm.targets.error !== null) {
            targetsError = (
                <FormComponentErrorMessage
                    text={vm.targets.error}
                    invalid={true}
                    data-testid="force-publish-targets-error"
                />
            );
        }
        targets = (
            <div className="flex flex-col gap-xs">
                <Renderer
                    value={vm.targets.value}
                    onChange={value => presenter.setTargets(value)}
                />
                {targetsError}
            </div>
        );
    }

    const actions = (
        <>
            <Button
                variant="secondary"
                text="Cancel"
                disabled={vm.saving}
                onClick={() => presenter.cancel()}
            />
            <Button
                variant="primary"
                text={vm.confirmLabel}
                disabled={vm.saving}
                onClick={() => presenter.submit()}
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
            dismissible={!vm.saving}
            size="md"
            actions={actions}
        >
            <div data-testid="force-publish-dialog" className="flex flex-col gap-md">
                {alert}
                <WorkflowPicker
                    label="User"
                    required={true}
                    placeholder="Search people"
                    icon={"none"}
                    size="md"
                    value={vm.user.value}
                    selected={vm.user.selected}
                    options={vm.user.options}
                    disabled={vm.user.locked || vm.saving}
                    clearable={false}
                    error={vm.user.error}
                    onSearch={search => presenter.searchUsers(search)}
                    onChange={id => presenter.setUser(id)}
                />
                <Select
                    label="App"
                    required={true}
                    size="md"
                    placeholder="Choose an app"
                    value={vm.app.value ?? undefined}
                    options={vm.app.options.map(option => ({
                        label: option.label,
                        value: option.id
                    }))}
                    disabled={vm.app.locked || vm.saving}
                    validation={appValidation}
                    onChange={value => presenter.setApp(value)}
                />
                {targets}
            </div>
        </Dialog>
    );
});
