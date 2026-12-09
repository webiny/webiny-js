import React from "react";
import { observer } from "mobx-react-lite";
import { Alert } from "@webiny/admin-ui";
import type { INavigationSettingsPresenter } from "../abstractions.js";

interface CodeChangedAlertProps {
    presenter: INavigationSettingsPresenter;
}

/** The banner above the form: what changed in code and the action that rebuilds the menus. */
export const CodeChangedAlert = observer(({ presenter }: CodeChangedAlertProps) => {
    const { vm } = presenter;
    const banner = vm.codeChanges;
    if (!banner) {
        return null;
    }
    const action = vm.canEdit ? (
        <Alert.Action
            text={banner.actionText}
            disabled={vm.rebuildAllDisabledReason !== null}
            onClick={() => void presenter.rebuildAll()}
        />
    ) : undefined;

    return (
        <Alert type={"warning"} actions={action}>
            <div>{banner.title}</div>
            {banner.lines.map(line => (
                <div key={line}>{line}</div>
            ))}
        </Alert>
    );
});
