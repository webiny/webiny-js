import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import type { NavigationSettingsPresenter } from "~/admin/presentation/NavigationSettings/abstractions.js";

interface CodeChangedAlertProps {
    presenter: NavigationSettingsPresenter.Interface;
}

/** The banner above the split view: what changed in code and the action that rebuilds the menus. */
export const CodeChangedAlert = createReactiveComponent(({ presenter }: CodeChangedAlertProps) => {
    const { vm } = presenter;
    const banner = vm.codeChanges;
    if (!banner) {
        return null;
    }
    const reason = vm.rebuildAllDisabledReason;
    let action: React.ReactNode = undefined;
    if (vm.canEdit) {
        const button = (
            <Alert.Action
                text={banner.actionText}
                disabled={reason !== null || banner.pending}
                onClick={() => void presenter.rebuildAll()}
            />
        );
        action = button;
        if (reason !== null) {
            action = <DisabledWithReason reason={reason}>{button}</DisabledWithReason>;
        }
    }

    return (
        <Alert type={"warning"} variant={"subtle"} actions={action}>
            <div>{banner.title}</div>
            {banner.lines.map(line => (
                <div key={line}>{line}</div>
            ))}
            {banner.note ? <Text size={"sm"}>{banner.note}</Text> : null}
        </Alert>
    );
});
