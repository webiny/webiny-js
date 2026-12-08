import React, { useEffect } from "react";
import { Alert, Loader, ProgressBar, Text } from "@webiny/admin-ui";
import { useFeature, useRoute } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { ConsentLayout } from "@webiny/oauth/admin/index.js";
import { Routes } from "~/admin/routes.js";
import { UploadDropZone } from "./UploadDropZone.js";
import { UploadPagePresenterFeature } from "./feature.js";

/**
 * Where an agent's `requestFileUpload` link sends the person: they drop the file, it goes to File
 * Manager in the request's tenant, and the agent picks it up with `getFileUploadRequest`.
 */
export const UploadPageScreen = createReactiveComponent(function UploadPageScreen() {
    const { presenter } = useFeature(UploadPagePresenterFeature);
    const { route } = useRoute(Routes.Upload);
    const requestId = route?.params?.id;

    useEffect(() => {
        presenter.init(requestId);
        return () => presenter.dispose();
    }, [requestId]);

    const { vm } = presenter;

    if (vm.status === "error") {
        return (
            <ConsentLayout title={"Can't upload the file"}>
                <Alert type={"danger"}>{vm.error}</Alert>
            </ConsentLayout>
        );
    }

    if (vm.status === "uploaded") {
        return (
            <ConsentLayout title={"File uploaded"}>
                <Alert type={"success"}>{vm.doneMessage}</Alert>
            </ConsentLayout>
        );
    }

    if (vm.status === "ready" || vm.status === "uploading") {
        return (
            <ConsentLayout title={`Upload a file for ${vm.clientName}`}>
                <div className={"flex flex-col gap-md"}>
                    <Text as={"div"} size={"md"}>
                        {vm.description}
                    </Text>
                    {vm.note ? (
                        <Alert type={"info"} data-testid={"mcp-upload-note"}>
                            {vm.note}
                        </Alert>
                    ) : null}
                    {vm.error ? <Alert type={"danger"}>{vm.error}</Alert> : null}
                    {vm.status === "uploading" ? (
                        <div className={"flex flex-col gap-xs"}>
                            <Text as={"div"} size={"sm"}>{`Uploading ${vm.fileName}...`}</Text>
                            <ProgressBar value={vm.progress} />
                        </div>
                    ) : (
                        <UploadDropZone presenter={presenter} />
                    )}
                </div>
            </ConsentLayout>
        );
    }

    let loadingText = "Loading the request...";
    if (vm.status === "switchingTenant") {
        loadingText = "Opening the request's tenant...";
    }
    return (
        <ConsentLayout title={"Upload a file"}>
            <div className={"flex justify-center py-lg"}>
                <Loader text={loadingText} />
            </div>
        </ConsentLayout>
    );
});
