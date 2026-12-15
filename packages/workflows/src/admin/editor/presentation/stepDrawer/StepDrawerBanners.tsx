import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import type { StepDrawerAlertVm } from "./abstractions.js";
import { STEP_DRAWER_MESSAGES } from "./stepDrawerMessages.js";
import { STEP_DRAWER_TAB } from "./stepDrawerTabs.js";
import { STEP_ERROR_TAB_LABELS } from "./stepDrawerTabs.js";
import type { StepErrorTab } from "./stepDrawerTabs.js";

export interface StepDrawerBannersProps {
    licenceAlert: StepDrawerAlertVm | null;
    notice: string | null;
    topError: string | null;
    errorTab: StepErrorTab | null;
    activeTabId: string | null;
    onShowErrorTab(): void;
}

export const StepDrawerBanners = (props: StepDrawerBannersProps) => {
    const { licenceAlert, notice, topError, errorTab, activeTabId } = props;

    let showTabBanner = false;
    if (errorTab !== null && activeTabId !== null) {
        showTabBanner = activeTabId !== STEP_DRAWER_TAB[errorTab];
    }

    return (
        <>
            {licenceAlert && (
                <Alert type={"warning"} variant={"subtle"}>
                    <Heading level={6}>{licenceAlert.title}</Heading>
                    {licenceAlert.text}
                </Alert>
            )}
            {notice !== null && (
                <Alert type={"info"} variant={"subtle"}>
                    {notice}
                </Alert>
            )}
            {topError && (
                <Alert type={"danger"} variant={"subtle"}>
                    {topError}
                </Alert>
            )}
            {showTabBanner && errorTab !== null && (
                <Alert
                    type={"danger"}
                    variant={"subtle"}
                    actions={
                        <Alert.Action
                            text={STEP_DRAWER_MESSAGES.show}
                            onClick={props.onShowErrorTab}
                        />
                    }
                >
                    {STEP_DRAWER_MESSAGES.errorOnTab(STEP_ERROR_TAB_LABELS[errorTab])}
                </Alert>
            )}
        </>
    );
};
