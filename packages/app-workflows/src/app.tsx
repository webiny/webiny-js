import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { useFeatureFlags } from "@webiny/app-admin";
import { SecurityPermissions } from "~/presentation/permissions/index.js";
import { ActiveReviewTrashFeature } from "~/review/trash/feature.js";
import { ActiveReviewWarningConfig } from "~/review/trash/components/ActiveReviewWarningConfig.js";
import { ReviewDashboardWidgets } from "~/review/mounting/components/ReviewDashboardWidgets.js";
import { TargetReviewPresenterFeature } from "~/review/presentation/targetReview/feature.js";
import { ReviewActionDialogPresenterFeature } from "~/review/presentation/actionDialog/feature.js";
import { ReviewerPickerPresenterFeature } from "~/review/presentation/reviewerPicker/feature.js";
import { RequestReviewPresenterFeature } from "~/review/presentation/requestReview/feature.js";
import { ReviewDetailsPresenterFeature } from "~/review/presentation/reviewDetails/feature.js";
import { ReviewListPresenterFeature } from "~/review/presentation/reviewList/feature.js";
import { ReviewWidgetPresenterFeature } from "~/review/presentation/reviewWidget/feature.js";
import { ReassignDialogPresenterFeature } from "~/review/presentation/actionDialog/reassignFeature.js";
import { ReviewServicesFeature } from "~/review/feature.js";
import { WorkflowConfigServicesFeature } from "~/config/feature.js";
import { WorkflowEditorServicesFeature } from "~/editor/feature.js";
import { WorkflowSettingsServicesFeature } from "~/settings/feature.js";
import { WorkflowEditorConfig } from "~/editor/WorkflowEditorConfig.js";
import { ExclusionsSettings } from "~/settings/mounting/ExclusionsSettings.js";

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
