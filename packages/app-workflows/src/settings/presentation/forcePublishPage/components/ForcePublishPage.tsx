import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { useWorkflowsPermission } from "~/presentation/permissions/useWorkflowsPermission.js";
import { SettingsLoadError } from "~/settings/presentation/components/SettingsLoadError.js";
import { SettingsLoading } from "~/settings/presentation/components/SettingsLoading.js";
import { SettingsNamesBanner } from "~/settings/presentation/components/SettingsNamesBanner.js";
import { SettingsNoAccess } from "~/settings/presentation/components/SettingsNoAccess.js";
import { SettingsPageHeader } from "~/settings/presentation/components/SettingsPageHeader.js";
import { ForcePublishDialogHost } from "~/settings/presentation/forcePublishDialog/components/ForcePublishDialogHost.js";
import { RemoveForcePublishDialogHost } from "~/settings/presentation/removeForcePublishDialog/components/RemoveForcePublishDialogHost.js";
import { ForcePublishPagePresenterFeature } from "../feature.js";
import { FORCE_PUBLISH_ADD_LABEL } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_EMPTY_TEXT } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_EMPTY_TITLE } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_LOAD_ERROR_TEXT } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_LOAD_ERROR_TITLE } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_NAMES_FAILED } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_PAGE_SUB } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_PAGE_TITLE } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_NO_ACCESS_TEXT } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_NO_ACCESS_TITLE } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_TRY_AGAIN } from "../forcePublishCopy.js";
import { ForcePublishTable } from "./ForcePublishTable.js";

/*
 * The Force publish page. The view passes the viewer's `editor` permission to `init` and renders
 * only the presenter's view model. The open dialog is `vm.dialog`; its host is keyed by kind, user
 * and app, so a switch remounts it.
 */
export const ForcePublishPage = createReactiveComponent(function ForcePublishPage() {
    const { presenter } = useFeature(ForcePublishPagePresenterFeature);
    const permission = useWorkflowsPermission();
    const canManage = permission.editor;

    useEffect(() => {
        void presenter.init({ canManage });
        return () => {
            presenter.dispose();
        };
    }, [presenter, canManage]);

    const vm = presenter.vm;

    let body: React.ReactNode = null;
    if (vm.status === "loading") {
        body = (
            <SettingsLoading testId="force-publish-loading" rowTestId="force-publish-loading-row" />
        );
    } else if (vm.status === "failed") {
        body = (
            <SettingsLoadError
                testId="force-publish-load-error"
                title={FORCE_PUBLISH_LOAD_ERROR_TITLE}
                text={FORCE_PUBLISH_LOAD_ERROR_TEXT}
                tryAgain={FORCE_PUBLISH_TRY_AGAIN}
                onRetry={() => presenter.reload()}
            />
        );
    } else if (vm.status === "noAccess") {
        body = (
            <SettingsNoAccess
                testId="force-publish-no-access"
                title={FORCE_PUBLISH_NO_ACCESS_TITLE}
                text={FORCE_PUBLISH_NO_ACCESS_TEXT}
            />
        );
    } else {
        let namesBanner: React.ReactNode = null;
        if (vm.namesFailed) {
            namesBanner = (
                <SettingsNamesBanner
                    testId="force-publish-names-banner"
                    text={FORCE_PUBLISH_NAMES_FAILED}
                    tryAgain={FORCE_PUBLISH_TRY_AGAIN}
                    onRetry={() => presenter.retryNames()}
                />
            );
        }

        let add: React.ReactNode = null;
        if (vm.canAdd) {
            add = (
                <div className="flex justify-end">
                    <Button
                        variant="primary"
                        text={FORCE_PUBLISH_ADD_LABEL}
                        icon={<AddIcon />}
                        size="sm"
                        onClick={() => presenter.openAdd()}
                    />
                </div>
            );
        }

        let list: React.ReactNode = <ForcePublishTable presenter={presenter} />;
        if (vm.empty) {
            list = (
                <EmptyState
                    type="content"
                    title={FORCE_PUBLISH_EMPTY_TITLE}
                    description={FORCE_PUBLISH_EMPTY_TEXT}
                />
            );
        }

        body = (
            <div className="flex flex-col gap-md">
                {namesBanner}
                {add}
                {list}
            </div>
        );
    }

    const request = vm.dialog;
    let dialog: React.ReactNode = null;
    if (request !== null && request.kind === "remove" && request.userId && request.app) {
        dialog = (
            <RemoveForcePublishDialogHost
                key={`remove:${request.userId}:${request.app}`}
                source={presenter}
                userId={request.userId}
                app={request.app}
            />
        );
    } else if (request !== null && request.kind !== "remove") {
        dialog = (
            <ForcePublishDialogHost
                key={`${request.kind}:${request.userId ?? ""}:${request.app ?? ""}`}
                source={presenter}
                mode={request.kind}
                userId={request.userId}
                app={request.app}
            />
        );
    }

    return (
        <div data-testid="force-publish-page" className="flex flex-col">
            <SettingsPageHeader title={FORCE_PUBLISH_PAGE_TITLE} sub={FORCE_PUBLISH_PAGE_SUB} />
            <div className="px-lg pb-lg">{body}</div>
            {dialog}
        </div>
    );
});
