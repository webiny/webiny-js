import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { EffectiveBaseUrl } from "~/admin/domain/settings/EffectiveBaseUrl.js";
import type { NavigationSettingsPresenter } from "~/admin/presentation/NavigationSettings/abstractions.js";

const BASE_URL_TEXT = "Base URL is not set, so menu URLs are relative.";
const SET_BASE_URL_TEXT = "Set base URL";

export interface ScreenAlertsProps {
    presenter: NavigationSettingsPresenter.Interface;
}

/** The base URL warning and the issues that belong to no row. */
export const ScreenAlerts = createReactiveComponent(({ presenter }: ScreenAlertsProps) => {
    const { vm } = presenter;
    let actions: React.ReactNode = undefined;
    if (vm.canEdit) {
        actions = (
            <Alert.Action
                text={SET_BASE_URL_TEXT}
                onClick={() => presenter.focusSetting(EffectiveBaseUrl.KEY)}
            />
        );
    }
    return (
        <>
            {vm.baseUrlMissing ? (
                <Alert type={"warning"} variant={"subtle"} size={"sm"} actions={actions}>
                    {BASE_URL_TEXT}
                </Alert>
            ) : null}
            {vm.generalErrors.length > 0 ? (
                <Alert type={"danger"}>
                    {vm.generalErrors.map(message => (
                        <div key={message}>{message}</div>
                    ))}
                </Alert>
            ) : null}
        </>
    );
});
