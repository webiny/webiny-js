import { type Container } from "@webiny/feature/api";
import { createFeature } from "@webiny/feature/api";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { WorkflowModel } from "~/api/domain/workflow/workflow.model.js";
import { ReviewModel } from "~/api/domain/review/review.model.js";
import { AssignmentModel } from "~/api/domain/assignment/assignment.model.js";
import { WorkflowSettingsModel } from "~/api/domain/settings/settings.model.js";
import { NotificationTransportFeature } from "~/api/features/notifications/NotificationTransport/feature.js";
import { ReviewNotificationsFeature } from "~/api/features/notifications/feature.js";
import { WorkflowSharedFeature } from "~/api/features/workflow/shared/feature.js";
import { GetWorkflowFeature } from "~/api/features/workflow/GetWorkflow/feature.js";
import { ListWorkflowsFeature } from "~/api/features/workflow/ListWorkflows/feature.js";
import { StoreWorkflowFeature } from "~/api/features/workflow/StoreWorkflow/feature.js";
import { DeleteWorkflowFeature } from "~/api/features/workflow/DeleteWorkflow/feature.js";
import { ReviewSharedFeature } from "~/api/features/review/shared/feature.js";
import { ReviewLifecycleFeature } from "~/api/features/review/ReviewLifecycleFeature.js";
import { StuckStepFeature } from "~/api/features/stepRun/StuckStepService/feature.js";
import { RequestReviewFeature } from "~/api/features/review/RequestReview/feature.js";
import { GetReviewFeature } from "~/api/features/review/GetReview/feature.js";
import { StartReviewStepFeature } from "~/api/features/review/StartReviewStep/feature.js";
import { TakeOverReviewStepFeature } from "~/api/features/review/TakeOverReviewStep/feature.js";
import { ReassignReviewStepFeature } from "~/api/features/review/ReassignReviewStep/feature.js";
import { RestartReviewStepFeature } from "~/api/features/review/RestartReviewStep/feature.js";
import { ApproveReviewStepFeature } from "~/api/features/review/ApproveReviewStep/feature.js";
import { RejectReviewStepFeature } from "~/api/features/review/RejectReviewStep/feature.js";
import { CancelReviewFeature } from "~/api/features/review/CancelReview/feature.js";
import { OverrideReviewFeature } from "~/api/features/review/OverrideReview/feature.js";
import { ReviewActionsFeature } from "~/api/features/review/ReviewActionsFeature.js";
import { GetTargetReviewFeature } from "~/api/features/review/GetTargetReview/feature.js";
import { GetActiveTargetReviewFeature } from "~/api/features/review/GetActiveTargetReview/feature.js";
import { ListTargetReviewsFeature } from "~/api/features/review/ListTargetReviews/feature.js";
import { ListReviewsByTargetsFeature } from "~/api/features/review/ListReviewsByTargets/feature.js";
import { ListReviewCandidateTeamsFeature } from "~/api/features/review/ListReviewCandidateTeams/feature.js";
import { ListReviewsFeature } from "~/api/features/review/ListReviews/feature.js";
import { ListReviewedModelsFeature } from "~/api/features/review/ListReviewedModels/feature.js";
import { ListReviewsAcrossAppsFeature } from "~/api/features/review/ListReviewsAcrossApps/feature.js";
import { CancelTargetReviewsFeature } from "~/api/features/review/CancelTargetReviews/feature.js";
import { DeleteTargetReviewsFeature } from "~/api/features/review/DeleteTargetReviews/feature.js";
import { SyncTargetFolderFeature } from "~/api/features/review/SyncTargetFolder/feature.js";
import { GetBoundWorkflowFeature } from "~/api/features/workflow/GetBoundWorkflow/feature.js";
import { ReadableBlockingReviewsFeature } from "~/api/features/workflow/ReadableBlockingReviews/feature.js";
import { ListReviewAssignmentsFeature } from "~/api/features/assignment/ListReviewAssignments/feature.js";
import { AssignmentSharedFeature } from "~/api/features/assignment/shared/feature.js";
import { RoutingEvaluatorFeature } from "~/api/features/routing/RoutingEvaluatorService/feature.js";
import { RoutingStrategyFeature } from "~/api/features/routing/RoutingStrategyService/feature.js";
import { InspectRoutingFeature } from "~/api/features/routing/InspectRouting/feature.js";
import { ListStepCandidatesFeature } from "~/api/features/routing/ListStepCandidates/feature.js";
import { WorkflowSettingsSharedFeature } from "~/api/features/settings/shared/feature.js";
import { GetWorkflowSettingsFeature } from "~/api/features/settings/GetWorkflowSettings/feature.js";
import { SaveWorkflowSettingsFeature } from "~/api/features/settings/SaveWorkflowSettings/feature.js";
import { GetWorkflowSettingsForEditorFeature } from "~/api/features/config/GetWorkflowSettingsForEditor/feature.js";
import { SaveWorkflowSettingsForEditorFeature } from "~/api/features/config/SaveWorkflowSettingsForEditor/feature.js";
import { ListAutomationDefinitionsFeature } from "~/api/features/config/ListAutomationDefinitions/feature.js";
import { ListWorkflowAiToolsFeature } from "~/api/features/config/ListWorkflowAiTools/feature.js";
import { ListWorkflowNotificationTransportsFeature } from "~/api/features/config/ListWorkflowNotificationTransports/feature.js";
import { ListWorkflowStepTypesFeature } from "~/api/features/config/ListWorkflowStepTypes/feature.js";
import { ListWorkflowUsersFeature } from "~/api/features/config/ListWorkflowUsers/feature.js";
import { ListWorkflowTeamsFeature } from "~/api/features/config/ListWorkflowTeams/feature.js";
import { CurrentUserTeamsFeature } from "~/api/features/identity/CurrentUserTeams/feature.js";
import { CurrentReviewViewerFeature } from "~/api/features/identity/CurrentReviewViewer/feature.js";
import { CandidateReadAccessFeature } from "~/api/features/identity/CandidateReadAccess/feature.js";
import { CandidateFolderReadRulesFeature } from "~/api/features/identity/CandidateFolderReadRules/feature.js";
import { TeamReadShortcutFeature } from "~/api/features/identity/TeamReadShortcut/feature.js";
import { ReviewTeamLoaderFeature } from "~/api/features/identity/ReviewTeamLoader/feature.js";
import { WorkflowBypassServiceFeature } from "~/api/features/bypass/WorkflowBypassService/feature.js";
import { ReviewTaskAbortServiceFeature } from "~/api/features/stepRun/ReviewTaskAbortService/feature.js";
import { StepRunReachServiceFeature } from "~/api/features/stepRun/StepRunReachService/feature.js";
import { GetReviewStepRunFeature } from "~/api/features/stepRun/GetReviewStepRun/feature.js";
import { StepRunnerRegistryFeature } from "~/api/features/stepRun/StepRunnerRegistryService/feature.js";
import { StepRunStaleCheckFeature } from "~/api/features/stepRun/StepRunStaleCheckService/feature.js";
import { AutomationStepRunnerFeature } from "~/api/features/stepRun/AutomationStepRunner/feature.js";
import { StepRunScopeFeature } from "~/api/features/stepRun/StepRunScope/feature.js";
import { PublishRuleFeature } from "~/api/features/publishRule/feature.js";
import { WorkflowStepRunTaskFeature } from "~/api/features/stepRun/WorkflowStepRunTask/feature.js";
import { WorkflowsPermissionsFeature } from "~/api/features/permissions/WorkflowsPermissions/feature.js";
import { WorkflowEditorAccessFeature } from "~/api/features/permissions/WorkflowEditorAccess/feature.js";
import { AutomationDefinitionRegistryFeature } from "~/api/features/automation/AutomationDefinitionRegistryService/feature.js";
import { BuiltInAiToolsFeature } from "~/api/features/aiTools/BuiltInAiToolsFeature.js";
import { WorkflowAiToolRegistryFeature } from "~/api/features/aiTools/WorkflowAiToolRegistryService/feature.js";
import { StepTypesFeature } from "~/api/features/stepTypes/feature.js";
import { WorkflowModelFeature } from "~/api/features/model/feature.js";
import { WorkflowsSchemaFactory } from "~/api/graphql/WorkflowsSchemaFactory.js";
import { ReviewActionsSchemaFactory } from "~/api/graphql/ReviewActionsSchemaFactory.js";

export const WorkflowsFeature = createFeature({
    name: "Workflows",
    register(container: Container) {
        if (!container.resolve(FeatureFlags).get().isEnabled("advancedPublishingWorkflow")) {
            return;
        }

        container.register(WorkflowModel);
        container.register(ReviewModel);
        container.register(AssignmentModel);
        container.register(WorkflowSettingsModel);

        NotificationTransportFeature.register(container);
        ReviewNotificationsFeature.register(container);

        WorkflowModelFeature.register(container);

        StepTypesFeature.register(container);
        AutomationDefinitionRegistryFeature.register(container);
        WorkflowAiToolRegistryFeature.register(container);
        BuiltInAiToolsFeature.register(container);

        WorkflowSharedFeature.register(container);
        GetWorkflowFeature.register(container);
        ListWorkflowsFeature.register(container);
        StoreWorkflowFeature.register(container);
        DeleteWorkflowFeature.register(container);

        ReviewSharedFeature.register(container);
        ReviewLifecycleFeature.register(container);
        RequestReviewFeature.register(container);
        GetReviewFeature.register(container);
        StartReviewStepFeature.register(container);
        TakeOverReviewStepFeature.register(container);
        ReassignReviewStepFeature.register(container);
        RestartReviewStepFeature.register(container);
        ApproveReviewStepFeature.register(container);
        RejectReviewStepFeature.register(container);
        CancelReviewFeature.register(container);
        OverrideReviewFeature.register(container);
        ReviewActionsFeature.register(container);
        StuckStepFeature.register(container);

        GetTargetReviewFeature.register(container);
        GetActiveTargetReviewFeature.register(container);
        ListTargetReviewsFeature.register(container);
        ListReviewsByTargetsFeature.register(container);
        ListReviewCandidateTeamsFeature.register(container);
        ListReviewsFeature.register(container);
        ListReviewedModelsFeature.register(container);
        ListReviewsAcrossAppsFeature.register(container);
        DeleteTargetReviewsFeature.register(container);
        SyncTargetFolderFeature.register(container);
        CancelTargetReviewsFeature.register(container);
        GetBoundWorkflowFeature.register(container);
        ReadableBlockingReviewsFeature.register(container);

        RoutingEvaluatorFeature.register(container);
        RoutingStrategyFeature.register(container);
        InspectRoutingFeature.register(container);
        ListStepCandidatesFeature.register(container);

        AssignmentSharedFeature.register(container);
        ListReviewAssignmentsFeature.register(container);

        WorkflowSettingsSharedFeature.register(container);
        GetWorkflowSettingsFeature.register(container);
        SaveWorkflowSettingsFeature.register(container);

        GetWorkflowSettingsForEditorFeature.register(container);
        SaveWorkflowSettingsForEditorFeature.register(container);
        ListWorkflowStepTypesFeature.register(container);
        ListAutomationDefinitionsFeature.register(container);
        ListWorkflowAiToolsFeature.register(container);
        ListWorkflowNotificationTransportsFeature.register(container);
        ListWorkflowUsersFeature.register(container);
        ListWorkflowTeamsFeature.register(container);

        WorkflowsPermissionsFeature.register(container);
        WorkflowEditorAccessFeature.register(container);
        CurrentUserTeamsFeature.register(container);
        CurrentReviewViewerFeature.register(container);
        CandidateReadAccessFeature.register(container);
        CandidateFolderReadRulesFeature.register(container);
        TeamReadShortcutFeature.register(container);
        ReviewTeamLoaderFeature.register(container);

        WorkflowBypassServiceFeature.register(container);

        ReviewTaskAbortServiceFeature.register(container);
        StepRunReachServiceFeature.register(container);
        StepRunnerRegistryFeature.register(container);
        AutomationStepRunnerFeature.register(container);
        StepRunStaleCheckFeature.register(container);
        StepRunScopeFeature.register(container);
        PublishRuleFeature.register(container);
        WorkflowStepRunTaskFeature.register(container);
        GetReviewStepRunFeature.register(container);

        container.register(WorkflowsSchemaFactory);
        container.register(ReviewActionsSchemaFactory);
    }
});
