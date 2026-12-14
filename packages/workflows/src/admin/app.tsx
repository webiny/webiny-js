import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { useFeatureFlags } from "@webiny/app-admin";
import { SecurityPermissions } from "~/admin/presentation/permissions/index.js";
import { ActiveReviewTrashFeature } from "~/admin/review/trash/feature.js";
import { ActiveReviewWarningConfig } from "~/admin/review/trash/components/ActiveReviewWarningConfig.js";
import { ReviewDashboardWidgets } from "~/admin/review/mounting/components/ReviewDashboardWidgets.js";
import { TargetReviewPresenterFeature } from "~/admin/review/presentation/targetReview/feature.js";
import { ReviewActionDialogPresenterFeature } from "~/admin/review/presentation/actionDialog/feature.js";
import { ReviewerPickerPresenterFeature } from "~/admin/review/presentation/reviewerPicker/feature.js";
import { RequestReviewPresenterFeature } from "~/admin/review/presentation/requestReview/feature.js";
import { ReviewDetailsPresenterFeature } from "~/admin/review/presentation/reviewDetails/feature.js";
import { ReviewListPresenterFeature } from "~/admin/review/presentation/reviewList/feature.js";
import { ReviewWidgetPresenterFeature } from "~/admin/review/presentation/reviewWidget/feature.js";
import { ReassignDialogPresenterFeature } from "~/admin/review/presentation/actionDialog/reassignFeature.js";
import { ReviewServicesFeature } from "~/admin/review/feature.js";
import { WorkflowConfigServicesFeature } from "~/admin/config/feature.js";
import { WorkflowEditorServicesFeature } from "~/admin/editor/feature.js";
import { WorkflowSettingsServicesFeature } from "~/admin/settings/feature.js";
import { WorkflowEditorConfig } from "~/admin/editor/WorkflowEditorConfig.js";
import { ExclusionsSettings } from "~/admin/settings/mounting/ExclusionsSettings.js";

export const WorkflowsAdminApp = () => {
    const featureFlags = useFeatureFlags();

    if (!featureFlags.isEnabled("advancedPublishingWorkflow")) {
        return null;
    }

    return (
        <>
            <RegisterFeature feature={ReviewServicesFeature} />
            <RegisterFeature feature={WorkflowConfigServicesFeature} />
            <RegisterFeature feature={WorkflowEditorServicesFeature} />
            <RegisterFeature feature={WorkflowSettingsServicesFeature} />
            <RegisterFeature feature={TargetReviewPresenterFeature} />
            <RegisterFeature feature={ReviewActionDialogPresenterFeature} />
            <RegisterFeature feature={ReviewerPickerPresenterFeature} />
            <RegisterFeature feature={ReassignDialogPresenterFeature} />
            <RegisterFeature feature={RequestReviewPresenterFeature} />
            <RegisterFeature feature={ReviewDetailsPresenterFeature} />
            <RegisterFeature feature={ReviewListPresenterFeature} />
            <RegisterFeature feature={ReviewWidgetPresenterFeature} />
            <RegisterFeature feature={ActiveReviewTrashFeature} />
            <ActiveReviewWarningConfig />
            <ReviewDashboardWidgets />
            {/* At the root: an `AdminConfig` mounted later, inside the lazy screen, reaches the config only after a re-render. */}
            <WorkflowEditorConfig />
            <ExclusionsSettings />
            <SecurityPermissions />
        </>
    );
};
