import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { Skeleton } from "@webiny/admin-ui";
import { Alert } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";
import { useWorkflowsPermission } from "~/presentation/permissions/useWorkflowsPermission.js";
import { ForcePublishDialogHost } from "~/settings/presentation/forcePublishDialog/components/ForcePublishDialogHost.js";
import { RemoveForcePublishDialogHost } from "~/settings/presentation/removeForcePublishDialog/components/RemoveForcePublishDialogHost.js";
import { ForcePublishPagePresenterFeature } from "../feature.js";
import { FORCE_PUBLISH_ADD_LABEL } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_EMPTY_TEXT } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_EMPTY_TITLE } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_LOAD_ERROR_TEXT } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_LOAD_ERROR_TITLE } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_NAMES_FAILED } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_NO_ACCESS_TEXT } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_NO_ACCESS_TITLE } from "../forcePublishCopy.js";
import { FORCE_PUBLISH_TRY_AGAIN } from "../forcePublishCopy.js";
import { ForcePublishHeader } from "./ForcePublishHeader.js";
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
            <div data-testid="force-publish-loading" className="flex flex-col gap-md">
                <Skeleton type="text" />
                <Skeleton type="text" />
                <Skeleton type="text" />
            </div>
        );
    } else if (vm.status === "failed") {
        body = (
            <div
                data-testid="force-publish-load-error"
                className="flex flex-col items-center pt-xl"
            >
                <EmptyState
                    type="listing"
                    title={FORCE_PUBLISH_LOAD_ERROR_TITLE}
                    description={FORCE_PUBLISH_LOAD_ERROR_TEXT}
                    actions={
                        <Button
                            variant="tertiary"
                            text={FORCE_PUBLISH_TRY_AGAIN}
                            icon={<RefreshIcon />}
                            onClick={() => presenter.reload()}
                        />
                    }
                />
            </div>
        );
    } else if (vm.status === "noAccess") {
        body = (
            <div data-testid="force-publish-no-access" className="flex flex-col items-center pt-xl">
                <EmptyState
                    type="content"
                    title={FORCE_PUBLISH_NO_ACCESS_TITLE}
                    description={FORCE_PUBLISH_NO_ACCESS_TEXT}
                />
            </div>
        );
    } else {
        let namesBanner: React.ReactNode = null;
        if (vm.namesFailed) {
            namesBanner = (
                <Alert
                    type="danger"
                    variant="subtle"
                    data-testid="force-publish-names-banner"
                    actions={
                        <Alert.Action
                            text={FORCE_PUBLISH_TRY_AGAIN}
                            onClick={() => presenter.retryNames()}
                        />
                    }
                >
                    <div>{FORCE_PUBLISH_NAMES_FAILED}</div>
                </Alert>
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
            <ForcePublishHeader />
            <div className="px-lg pb-lg">{body}</div>
            {dialog}
        </div>
    );
});
