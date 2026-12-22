import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { useFeatureFlags } from "@webiny/app-admin";
import { WbContentReviews } from "~/admin/Components/ContentReviews/WbContentReviews.js";
import { WebsiteBuilderWorkflowsMenu } from "~/admin/Routes/index.js";
import { PageEditorConfig } from "~/admin/Components/index.js";
import { PagesList } from "~/admin/Components/index.js";
import { PageListWorkflowsFeature } from "~/admin/presentation/page/PageList/feature.js";
import { PageGetWorkflowsFeature } from "~/admin/presentation/page/PageGet/feature.js";
import { WbPageReviewFeature } from "~/admin/features/editorReview/feature.js";
import { WbReviewFeature } from "~/admin/features/gateway/feature.js";
import { WbWorkflowEditorMountingFeature } from "~/admin/features/editorMounting/feature.js";
import { WbWorkflowEditorFeature } from "~/admin/features/editorGateway/feature.js";
import { WbForcePublishFeature } from "~/admin/features/forcePublish/feature.js";
import { WbReviewCacheFeature } from "~/admin/features/cache/feature.js";
import { WbReviewTrashFeature } from "~/admin/features/trash/feature.js";
import { ForcePublishConfirmConfig } from "@webiny/workflows/admin/review/publishingOverrides/components/ForcePublishConfirmConfig.js";
import { RevisionListWorkflowsFeature } from "~/admin/presentation/page/RevisionList/feature.js";

export const WebsiteBuilderWorkflows = () => {
    const featureFlags = useFeatureFlags();

    if (!featureFlags.isEnabled("advancedPublishingWorkflow")) {
        return null;
    }

    return (
        <>
            <RegisterFeature feature={WbReviewFeature} />
            <RegisterFeature feature={WbWorkflowEditorFeature} />
            <RegisterFeature feature={WbForcePublishFeature} />
            <RegisterFeature feature={WbWorkflowEditorMountingFeature} />
            <WbContentReviews />
            <RegisterFeature feature={PageListWorkflowsFeature} />
            <RegisterFeature feature={PageGetWorkflowsFeature} />
            <RegisterFeature feature={WbPageReviewFeature} />
            <RegisterFeature feature={WbReviewCacheFeature} />
            <RegisterFeature feature={WbReviewTrashFeature} />
            <RegisterFeature feature={RevisionListWorkflowsFeature} />
            <ForcePublishConfirmConfig />
            <WebsiteBuilderWorkflowsMenu />
            <PageEditorConfig />
            <PagesList />
        </>
    );
};
