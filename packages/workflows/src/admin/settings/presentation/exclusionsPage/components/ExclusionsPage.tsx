import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { useWorkflowsPermission } from "~/admin/presentation/permissions/useWorkflowsPermission.js";
import { ZonedDay } from "~/admin/settings/model/time/ZonedDay.js";
import { ExclusionDialogHost } from "~/admin/settings/presentation/exclusionDialog/components/ExclusionDialogHost.js";
import { RemoveExclusionDialogHost } from "~/admin/settings/presentation/removeDialog/components/RemoveExclusionDialogHost.js";
import { SettingsLoadError } from "~/admin/settings/presentation/components/SettingsLoadError.js";
import { SettingsLoading } from "~/admin/settings/presentation/components/SettingsLoading.js";
import { SettingsNamesBanner } from "~/admin/settings/presentation/components/SettingsNamesBanner.js";
import { SettingsNoAccess } from "~/admin/settings/presentation/components/SettingsNoAccess.js";
import { SettingsPageHeader } from "~/admin/settings/presentation/components/SettingsPageHeader.js";
import { ExclusionsPagePresenterFeature } from "../feature.js";
import { EXCLUSIONS_LOAD_ERROR_TEXT } from "../exclusionsCopy.js";
import { EXCLUSIONS_LOAD_ERROR_TITLE } from "../exclusionsCopy.js";
import { EXCLUSIONS_NAMES_FAILED } from "../exclusionsCopy.js";
import { EXCLUSIONS_NO_ACCESS_TEXT } from "../exclusionsCopy.js";
import { EXCLUSIONS_NO_ACCESS_TITLE } from "../exclusionsCopy.js";
import { EXCLUSIONS_PAGE_SUB } from "../exclusionsCopy.js";
import { EXCLUSIONS_PAGE_TITLE } from "../exclusionsCopy.js";
import { EXCLUSIONS_TRY_AGAIN } from "../exclusionsCopy.js";
import { ExclusionsEmpty } from "./ExclusionsEmpty.js";
import { ExclusionsTable } from "./ExclusionsTable.js";
import { ExclusionsToolbar } from "./ExclusionsToolbar.js";

export const ExclusionsPage = createReactiveComponent(function ExclusionsPage() {
    const { presenter } = useFeature(ExclusionsPagePresenterFeature);
    const permission = useWorkflowsPermission();
    const canManage = permission.editor;

    useEffect(() => {
        const timeZone = ZonedDay.resolveViewerTimeZone();
        void presenter.init({ canManage, timeZone });
        return () => {
            presenter.dispose();
        };
    }, [presenter, canManage]);

    const vm = presenter.vm;

    let body: React.ReactNode = null;
    if (vm.status === "loading") {
        body = <SettingsLoading testId="exclusions-loading" rowTestId="exclusions-loading-row" />;
    } else if (vm.status === "failed") {
        body = (
            <SettingsLoadError
                testId="exclusions-load-error"
                title={EXCLUSIONS_LOAD_ERROR_TITLE}
                text={EXCLUSIONS_LOAD_ERROR_TEXT}
                tryAgain={EXCLUSIONS_TRY_AGAIN}
                onRetry={() => presenter.reload()}
            />
        );
    } else if (vm.status === "noAccess") {
        body = (
            <SettingsNoAccess
                testId="exclusions-no-access"
                title={EXCLUSIONS_NO_ACCESS_TITLE}
                text={EXCLUSIONS_NO_ACCESS_TEXT}
            />
        );
    } else {
        let namesBanner: React.ReactNode = null;
        if (vm.namesFailed) {
            namesBanner = (
                <div className="px-lg pb-md">
                    <SettingsNamesBanner
                        testId="exclusions-names-banner"
                        text={EXCLUSIONS_NAMES_FAILED}
                        tryAgain={EXCLUSIONS_TRY_AGAIN}
                        onRetry={() => presenter.retryNames()}
                    />
                </div>
            );
        }

        let list: React.ReactNode = <ExclusionsTable presenter={presenter} />;
        if (vm.empty !== null) {
            list = (
                <div className="px-lg pt-md pb-lg">
                    <ExclusionsEmpty
                        empty={vm.empty}
                        onClearSearch={() => presenter.setSearch("")}
                    />
                </div>
            );
        }

        body = (
            <>
                {namesBanner}
                <ExclusionsToolbar
                    tab={vm.tab}
                    tabs={vm.tabs}
                    search={vm.search}
                    canAdd={vm.canAdd}
                    presenter={presenter}
                />
                {list}
            </>
        );
    }

    if (vm.status !== "ready") {
        body = <div className="px-lg pb-lg">{body}</div>;
    }

    const request = vm.dialog;
    let dialog: React.ReactNode = null;
    if (request !== null && request.kind === "remove" && request.userId !== null) {
        dialog = (
            <RemoveExclusionDialogHost
                key={`remove:${request.userId}`}
                source={presenter}
                userId={request.userId}
            />
        );
    } else if (request !== null && request.kind !== "remove") {
        dialog = (
            <ExclusionDialogHost
                key={`${request.kind}:${request.userId ?? ""}`}
                source={presenter}
                mode={request.kind}
                userId={request.userId}
            />
        );
    }

    return (
        <div data-testid="exclusions-page" className="flex flex-col">
            <SettingsPageHeader title={EXCLUSIONS_PAGE_TITLE} sub={EXCLUSIONS_PAGE_SUB} />
            {body}
            {dialog}
        </div>
    );
});
