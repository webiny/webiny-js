import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { ScheduledActionsPresenterFeature } from "./presentation/scheduledActions/feature.js";
import { EditorConfig } from "./components/index.js";
import { BrowserConfig } from "./components/index.js";
import { ScheduledActionAlertDecorator } from "./components/index.js";
import { PublishScheduleNoticeDecorator } from "./components/index.js";
import { UnpublishScheduleNoticeDecorator } from "./components/index.js";

export const CmsScheduler = () => {
    return (
        <>
            <RegisterFeature feature={ScheduledActionsPresenterFeature} />
            <BrowserConfig />
            <EditorConfig />
            <ScheduledActionAlertDecorator />
            <PublishScheduleNoticeDecorator />
            <UnpublishScheduleNoticeDecorator />
        </>
    );
};
