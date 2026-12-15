import React from "react";
import { PageEditorConfig } from "@webiny/app-website-builder/presentation/pages/PageEditor/PageEditorConfig.js";
import { HasPermission } from "@webiny/app-website-builder/presentation/security/HasPermission.js";
import { PageReviewPublishButton } from "./PageReviewPublishButton.js";

const { Ui } = PageEditorConfig;

export const PageReviewPublishAction = () => {
    return (
        <Ui.TopBar.Action
            name={"buttonWorkflowPublish"}
            element={
                <HasPermission entity={"page"} action={"publish"}>
                    <PageReviewPublishButton />
                </HasPermission>
            }
        />
    );
};
