import React from "react";
import { PageEditorConfig as BaseConfig } from "@webiny/app-website-builder/presentation/pages/PageEditor/PageEditorConfig.js";
import { PageEditorTopBar } from "./PageEditorTopBar.js";
import { PageEditorLayout } from "./PageEditorLayout.js";
import { PageNewRevisionDecorator } from "./PageNewRevisionDecorator.js";
import { PageEditorAutoSave } from "./PageEditorAutoSave.js";
import { PageBasePublishDecorator } from "./PageBasePublishDecorator.js";
import { PageReviewPublishAction } from "./PageReviewPublishAction.js";
import { PageScheduleDecorator } from "./PageScheduleDecorator.js";

export const PageEditorConfig = () => {
    return (
        <>
            <PageEditorTopBar />
            <PageEditorLayout />
            <PageNewRevisionDecorator />
            <PageEditorAutoSave />
            <PageBasePublishDecorator />
            <PageScheduleDecorator />
            <BaseConfig>
                <PageReviewPublishAction />
            </BaseConfig>
        </>
    );
};
