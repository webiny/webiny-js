import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { useFeatureFlags } from "@webiny/app-admin";
import { CmsWorkflowEditor } from "~/admin/Routes/index.js";
import { CmsEntryReviewBar } from "~/admin/Components/ContentEntryForm/index.js";
import { CmsEntryReviewBlockedActions } from "~/admin/Components/ContentEntryForm/index.js";
import { CmsEntryReviewFormLock } from "~/admin/Components/ContentEntryForm/index.js";
import { CmsEntryReviewNewRevision } from "~/admin/Components/ContentEntryForm/index.js";
import { CmsEntryReviewNewRevisionButton } from "~/admin/Components/ContentEntryForm/index.js";
import { ForcePublishNoticeDecorator } from "~/admin/Components/ContentEntryForm/index.js";
import { CmsEntryReviewScheduleMenuItem } from "~/admin/Components/ContentEntryForm/index.js";
import { CmsContentReviews } from "~/admin/Components/ContentReviews/CmsContentReviews.js";
import { CmsContentReviewsSidebarItem } from "~/admin/Components/ContentReviews/CmsContentReviewsSidebarItem.js";
import { CmsEntryReviewFeature } from "~/admin/features/editorReview/feature.js";
import { CmsReviewMoveEntryAction } from "~/admin/Components/CmsEntriesList/CmsReviewMoveEntryAction.js";
import { CmsReviewScheduleEntryAction } from "~/admin/Components/CmsEntriesList/CmsReviewScheduleEntryAction.js";
import { CmsReviewPublishEntryAction } from "~/admin/Components/CmsEntriesList/CmsReviewPublishEntryAction.js";
import { CmsReviewBulkPublishAction } from "~/admin/Components/CmsEntriesList/CmsReviewBulkPublishAction.js";
import { CmsEntryFormFieldLockFeature } from "~/admin/features/formFieldLock/feature.js";
import { CmsWorkflowsFeature } from "~/admin/presentation/feature.js";
import { CmsWorkflowsCacheFeature } from "~/admin/features/feature.js";
import { CmsWorkflowEditorMountingFeature } from "~/admin/features/editorMounting/feature.js";
import { CmsReviewFeature } from "~/admin/features/gateway/feature.js";
import { CmsWorkflowEditorFeature } from "~/admin/features/editorGateway/feature.js";
import { CmsForcePublishFeature } from "~/admin/features/forcePublish/feature.js";
import { CmsContentReviewsPresenterFeature } from "~/admin/presentation/contentReviews/feature.js";
import { CmsReviewTrashFeature } from "~/admin/features/trash/feature.js";
import { ModelDeleteWorkflowError } from "~/admin/Components/ModelDelete/ModelDeleteWorkflowError.js";

export const CmsWorkflows = () => {
    const featureFlags = useFeatureFlags();

    if (!featureFlags.isEnabled("advancedPublishingWorkflow")) {
        return null;
    }

    return (
        <>
            <RegisterFeature feature={CmsReviewFeature} />
            <RegisterFeature feature={CmsWorkflowEditorFeature} />
            <RegisterFeature feature={CmsForcePublishFeature} />
            <RegisterFeature feature={CmsContentReviewsPresenterFeature} />
            <RegisterFeature feature={CmsWorkflowsFeature} />
            <RegisterFeature feature={CmsWorkflowsCacheFeature} />
            <RegisterFeature feature={CmsWorkflowEditorMountingFeature} />
            <RegisterFeature feature={CmsEntryReviewFeature} />
            <RegisterFeature feature={CmsReviewTrashFeature} />
            <RegisterFeature feature={CmsEntryFormFieldLockFeature} />
            <CmsContentReviews />
            <CmsContentReviewsSidebarItem />
            <CmsWorkflowEditor />
            <CmsEntryReviewBar />
            <CmsEntryReviewFormLock />
            <CmsEntryReviewBlockedActions />
            <CmsEntryReviewNewRevisionButton />
            <CmsEntryReviewScheduleMenuItem />
            <CmsEntryReviewNewRevision />
            <ForcePublishNoticeDecorator />
            <CmsReviewMoveEntryAction />
            <CmsReviewScheduleEntryAction />
            <CmsReviewPublishEntryAction />
            <CmsReviewBulkPublishAction />
            <ModelDeleteWorkflowError />
        </>
    );
};
