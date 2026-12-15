import { describe, expect, it } from "vitest";
import { MailerService } from "@webiny/api-mailer";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { GetWorkflowUseCase } from "~/api/features/workflow/GetWorkflow/index.js";
import { ListWorkflowsUseCase } from "~/api/features/workflow/ListWorkflows/index.js";
import { StoreWorkflowUseCase } from "~/api/features/workflow/StoreWorkflow/index.js";
import { DeleteWorkflowUseCase } from "~/api/features/workflow/DeleteWorkflow/index.js";
import { RequestReviewUseCase } from "~/api/features/review/RequestReview/index.js";
import { GetReviewUseCase } from "~/api/features/review/GetReview/index.js";
import { GetReviewStepRunUseCase } from "~/api/features/stepRun/GetReviewStepRun/index.js";
import { StepRunner } from "~/api/features/stepRun/StepRunner/index.js";
import { StepRunnerRegistryService } from "~/api/features/stepRun/StepRunnerRegistryService/index.js";
import { StepRunStaleCheckService } from "~/api/features/stepRun/StepRunStaleCheckService/index.js";
import { StuckStepService } from "~/api/features/stepRun/StuckStepService/index.js";
import { StartReviewStepUseCase } from "~/api/features/review/StartReviewStep/index.js";
import { TakeOverReviewStepUseCase } from "~/api/features/review/TakeOverReviewStep/index.js";
import { ReassignReviewStepUseCase } from "~/api/features/review/ReassignReviewStep/index.js";
import { RestartReviewStepUseCase } from "~/api/features/review/RestartReviewStep/index.js";
import { ApproveReviewStepUseCase } from "~/api/features/review/ApproveReviewStep/index.js";
import { RejectReviewStepUseCase } from "~/api/features/review/RejectReviewStep/index.js";
import { CancelReviewUseCase } from "~/api/features/review/CancelReview/index.js";
import { GetTargetReviewUseCase } from "~/api/features/review/GetTargetReview/index.js";
import { ListReviewCandidateTeamsUseCase } from "~/api/features/review/ListReviewCandidateTeams/index.js";
import { ListTargetReviewsUseCase } from "~/api/features/review/ListTargetReviews/index.js";
import { ListReviewsUseCase } from "~/api/features/review/ListReviews/index.js";
import { ReviewListLimits } from "~/api/features/review/ListReviews/ReviewListLimits.js";
import { CancelTargetReviewsUseCase } from "~/api/features/review/CancelTargetReviews/index.js";
import { DeleteTargetReviewsUseCase } from "~/api/features/review/DeleteTargetReviews/index.js";
import { GetBoundWorkflowUseCase } from "~/api/features/workflow/GetBoundWorkflow/index.js";
import { ReviewSaver } from "~/api/features/review/ReviewSaver/abstractions.js";
import { ReviewStepReacher } from "~/api/features/review/ReviewStepReacher/abstractions.js";
import { ReviewTargetLoader } from "~/api/features/review/ReviewTargetLoader/index.js";
import { ReviewTargetSync } from "~/api/features/review/ReviewTargetSync/index.js";
import { ReviewTargetReadAccess } from "~/api/features/review/ReviewTargetReadAccess/index.js";
import { ReviewRecipientReadFilter } from "~/api/features/notifications/ReviewRecipientReadFilter/index.js";
import { ReviewTargetFolderChain } from "~/api/features/review/ReviewTargetFolderChain/index.js";
import { ReviewTargetEditor } from "~/api/features/review/ReviewTargetEditor/index.js";
import { ReviewTargetEditorService } from "~/api/features/review/ReviewTargetEditorService/index.js";
import { ReviewTargetUpdateGuard } from "~/api/features/review/ReviewTargetUpdateGuard/index.js";
import { ReviewTargetFolderChangeGuard } from "~/api/features/review/ReviewTargetFolderChangeGuard/index.js";
import { RoutingEvaluatorService } from "~/api/features/routing/RoutingEvaluatorService/index.js";
import { RoutingStrategyService } from "~/api/features/routing/RoutingStrategyService/index.js";
import { StepAssignmentResolver } from "~/api/features/review/StepAssignmentResolver/index.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { ListReviewAssignmentsUseCase } from "~/api/features/assignment/ListReviewAssignments/index.js";
import { InspectRoutingUseCase } from "~/api/features/routing/InspectRouting/index.js";
import { ListStepCandidatesUseCase } from "~/api/features/routing/ListStepCandidates/index.js";
import { AssignmentRepository } from "~/api/domain/assignment/abstractions/AssignmentRepository.js";
import { GetWorkflowSettingsUseCase } from "~/api/features/settings/GetWorkflowSettings/index.js";
import { SaveWorkflowSettingsUseCase } from "~/api/features/settings/SaveWorkflowSettings/index.js";
import { GetWorkflowSettingsForEditorUseCase } from "~/api/features/config/GetWorkflowSettingsForEditor/index.js";
import { SaveWorkflowSettingsForEditorUseCase } from "~/api/features/config/SaveWorkflowSettingsForEditor/index.js";
import { ListAutomationDefinitionsUseCase } from "~/api/features/config/ListAutomationDefinitions/index.js";
import { ListWorkflowNotificationTransportsUseCase } from "~/api/features/config/ListWorkflowNotificationTransports/index.js";
import { ListWorkflowAiToolsUseCase } from "~/api/features/config/ListWorkflowAiTools/index.js";
import { ListWorkflowStepTypesUseCase } from "~/api/features/config/ListWorkflowStepTypes/index.js";
import { ListWorkflowUsersUseCase } from "~/api/features/config/ListWorkflowUsers/index.js";
import { ListWorkflowTeamsUseCase } from "~/api/features/config/ListWorkflowTeams/index.js";
import { WorkflowRepository } from "~/api/domain/workflow/abstractions/WorkflowRepository.js";
import { WorkflowModelProvider } from "~/api/domain/workflow/abstractions/WorkflowModelProvider.js";
import { ReviewModelProvider } from "~/api/domain/review/abstractions/ReviewModelProvider.js";
import { AssignmentModelProvider } from "~/api/domain/assignment/abstractions/AssignmentModelProvider.js";
import { WorkflowSettingsModelProvider } from "~/api/domain/settings/abstractions/WorkflowSettingsModelProvider.js";
import { WorkflowSettingsRepository } from "~/api/domain/settings/abstractions/WorkflowSettingsRepository.js";
import { NotificationTransport } from "~/api/features/notifications/NotificationTransport/index.js";
import { CurrentUserTeams } from "~/api/features/identity/CurrentUserTeams/index.js";
import { CurrentReviewViewer } from "~/api/features/identity/CurrentReviewViewer/index.js";
import { CandidateReadAccess } from "~/api/features/identity/CandidateReadAccess/index.js";
import { WorkflowBypassService } from "~/api/features/bypass/WorkflowBypassService/index.js";
import { ReviewTaskAbortService } from "~/api/features/stepRun/ReviewTaskAbortService/index.js";
import { StepRunReachService } from "~/api/features/stepRun/StepRunReachService/index.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID } from "~/api/features/notifications/shared/constants.js";
import { STEP_RUN_TASK_DEFINITION_ID } from "~/api/features/stepRun/constants.js";
import {
    AutomationDefinition,
    type AutomationOutcome,
    type AutomationRunParams,
    type IAutomationDefinition
} from "~/api/features/automation/AutomationDefinition/index.js";
import { AutomationDefinitionRegistryService } from "~/api/features/automation/AutomationDefinitionRegistryService/index.js";
import { WorkflowAiTool } from "~/api/features/aiTools/WorkflowAiTool/index.js";
import { WorkflowAiToolRegistryService } from "~/api/features/aiTools/WorkflowAiToolRegistryService/index.js";
import { StepType } from "~/api/features/stepTypes/StepType/index.js";
import { StepTypeRegistryService } from "~/api/features/stepTypes/StepTypeRegistryService/index.js";
import { WorkflowsPermissions } from "~/api/features/permissions/WorkflowsPermissions/index.js";
import { WorkflowEditorAccess } from "~/api/features/permissions/WorkflowEditorAccess/index.js";
import { ApprovedReviewPublishRule } from "~/api/features/publishRule/ApprovedReviewPublishRule/index.js";
import { ForcePublishMarkers } from "~/api/features/publishRule/ForcePublishMarkers/index.js";
import { ScheduledPublishRun } from "~/api/features/publishRule/ScheduledPublishRun/index.js";
import { ReviewActionGuard } from "~/api/features/review/ReviewActionGuard/index.js";
import { AuthorizedGetReviewUseCase } from "~/api/features/review/AuthorizedGetReview/index.js";
import { AuthorizedGetReviewStepRunUseCase } from "~/api/features/review/AuthorizedGetReviewStepRun/index.js";
import { AuthorizedListReviewStepCandidatesUseCase } from "~/api/features/review/AuthorizedListReviewStepCandidates/index.js";
import { AuthorizedStartReviewStepUseCase } from "~/api/features/review/AuthorizedStartReviewStep/index.js";
import { AuthorizedTakeOverReviewStepUseCase } from "~/api/features/review/AuthorizedTakeOverReviewStep/index.js";
import { AuthorizedReassignReviewStepUseCase } from "~/api/features/review/AuthorizedReassignReviewStep/index.js";
import { AuthorizedRestartReviewStepUseCase } from "~/api/features/review/AuthorizedRestartReviewStep/index.js";
import { AuthorizedApproveReviewStepUseCase } from "~/api/features/review/AuthorizedApproveReviewStep/index.js";
import { AuthorizedRejectReviewStepUseCase } from "~/api/features/review/AuthorizedRejectReviewStep/index.js";
import { AuthorizedCancelReviewUseCase } from "~/api/features/review/AuthorizedCancelReview/index.js";

// Type-level pin of the public automation exports (R134), checked by `check:test:types`.
type AutomationExports = [AutomationOutcome, AutomationRunParams, IAutomationDefinition];
export type { AutomationExports };

describe("WorkflowsFeature registration", () => {
    it("registers every workflows abstraction once (D18)", async () => {
        // `NotificationTransport` depends on the mailer, which the test context does not provide.
        const { context } = await createContextHandler({
            setup: container => {
                container.registerInstance(MailerService, {} as MailerService.Interface);
            }
        });
        const { container } = context;

        expect(container.resolveAll(GetWorkflowUseCase)).toHaveLength(1);
        expect(container.resolveAll(ListWorkflowsUseCase)).toHaveLength(1);
        expect(container.resolveAll(StoreWorkflowUseCase)).toHaveLength(1);
        expect(container.resolveAll(DeleteWorkflowUseCase)).toHaveLength(1);
        expect(container.resolveAll(RequestReviewUseCase)).toHaveLength(1);
        expect(container.resolveAll(GetReviewUseCase)).toHaveLength(1);
        expect(container.resolveAll(GetReviewStepRunUseCase)).toHaveLength(1);
        expect(container.resolveAll(ReviewActionGuard)).toHaveLength(1);
        expect(container.resolveAll(AuthorizedGetReviewUseCase)).toHaveLength(1);
        expect(container.resolveAll(AuthorizedGetReviewStepRunUseCase)).toHaveLength(1);
        expect(container.resolveAll(AuthorizedListReviewStepCandidatesUseCase)).toHaveLength(1);
        expect(container.resolveAll(AuthorizedStartReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(AuthorizedTakeOverReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(AuthorizedReassignReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(AuthorizedRestartReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(AuthorizedApproveReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(AuthorizedRejectReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(AuthorizedCancelReviewUseCase)).toHaveLength(1);
        expect(container.resolveAll(StuckStepService)).toHaveLength(1);
        expect(container.resolveAll(StepRunStaleCheckService)).toHaveLength(1);
        expect(container.resolveAll(StepRunnerRegistryService)).toHaveLength(1);
        // The built-in automation runner; later sub-phases register their own next to it (R168).
        expect(container.resolveAll(StepRunner)).toHaveLength(1);
        expect(container.resolveAll(StartReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(TakeOverReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(ReassignReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(RestartReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(ApproveReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(RejectReviewStepUseCase)).toHaveLength(1);
        expect(container.resolveAll(CancelReviewUseCase)).toHaveLength(1);
        expect(container.resolveAll(GetTargetReviewUseCase)).toHaveLength(1);
        expect(container.resolveAll(ReviewTargetUpdateGuard)).toHaveLength(1);
        expect(container.resolveAll(ReviewTargetFolderChangeGuard)).toHaveLength(1);
        expect(container.resolveAll(ListTargetReviewsUseCase)).toHaveLength(1);
        expect(container.resolveAll(ListReviewCandidateTeamsUseCase)).toHaveLength(1);
        expect(container.resolveAll(ListReviewsUseCase)).toHaveLength(1);
        expect(container.resolveAll(ReviewListLimits)).toHaveLength(1);
        expect(container.resolveAll(DeleteTargetReviewsUseCase)).toHaveLength(1);
        expect(container.resolveAll(CancelTargetReviewsUseCase)).toHaveLength(1);
        expect(container.resolveAll(GetBoundWorkflowUseCase)).toHaveLength(1);
        expect(container.resolveAll(ReviewSaver)).toHaveLength(1);
        expect(container.resolveAll(ReviewStepReacher)).toHaveLength(1);
        expect(container.resolveAll(StepTypeRegistryService)).toHaveLength(1);
        // `review` and `automation` (ai-powerups registers `ai`, R177).
        expect(container.resolveAll(StepType)).toHaveLength(2);
        expect(container.resolveAll(AutomationDefinitionRegistryService)).toHaveLength(1);
        // No built-in automation (R155): developers register definitions.
        expect(container.resolveAll(AutomationDefinition)).toHaveLength(0);
        // The AI tool registry and the two built-in tools (Task 10)
        expect(container.resolveAll(WorkflowAiToolRegistryService)).toHaveLength(1);
        expect(container.resolveAll(WorkflowAiTool)).toHaveLength(2);
        /*
         * No default loader, sync or target read access: the app adapters register one per
         * namespace. The only read access is the test handler's `FakeReviewTargetReadAccess`.
         */
        expect(container.resolveAll(ReviewTargetLoader)).toHaveLength(0);
        expect(container.resolveAll(ReviewTargetSync)).toHaveLength(0);
        expect(container.resolveAll(ReviewTargetReadAccess)).toHaveLength(1);
        expect(container.resolveAll(ReviewTargetFolderChain)).toHaveLength(0);
        // The editor service is registered; the adapters register the editors (Tasks 11-13).
        expect(container.resolveAll(ReviewTargetEditorService)).toHaveLength(1);
        expect(container.resolveAll(ReviewTargetEditor)).toHaveLength(0);
        expect(container.resolveAll(RoutingEvaluatorService)).toHaveLength(1);
        expect(container.resolveAll(RoutingStrategyService)).toHaveLength(1);
        expect(container.resolveAll(CandidateReadAccess)).toHaveLength(1);
        expect(container.resolveAll(ApprovedReviewPublishRule)).toHaveLength(1);
        expect(container.resolveAll(ForcePublishMarkers)).toHaveLength(1);
        expect(container.resolveAll(ScheduledPublishRun)).toHaveLength(1);
        expect(container.resolveAll(StepAssignmentResolver)).toHaveLength(1);
        expect(container.resolveAll(ReviewRepository)).toHaveLength(1);
        expect(container.resolveAll(AssignmentRepository)).toHaveLength(1);
        expect(container.resolveAll(ListReviewAssignmentsUseCase)).toHaveLength(1);
        expect(container.resolveAll(InspectRoutingUseCase)).toHaveLength(1);
        expect(container.resolveAll(ListStepCandidatesUseCase)).toHaveLength(1);
        expect(container.resolveAll(GetWorkflowSettingsUseCase)).toHaveLength(1);
        expect(container.resolveAll(SaveWorkflowSettingsUseCase)).toHaveLength(1);
        expect(container.resolveAll(GetWorkflowSettingsForEditorUseCase)).toHaveLength(1);
        expect(container.resolveAll(SaveWorkflowSettingsForEditorUseCase)).toHaveLength(1);
        expect(container.resolveAll(ListWorkflowStepTypesUseCase)).toHaveLength(1);
        expect(container.resolveAll(ListAutomationDefinitionsUseCase)).toHaveLength(1);
        expect(container.resolveAll(ListWorkflowAiToolsUseCase)).toHaveLength(1);
        expect(container.resolveAll(ListWorkflowNotificationTransportsUseCase)).toHaveLength(1);
        expect(container.resolveAll(ListWorkflowUsersUseCase)).toHaveLength(1);
        expect(container.resolveAll(ListWorkflowTeamsUseCase)).toHaveLength(1);
        expect(container.resolveAll(WorkflowRepository)).toHaveLength(1);
        expect(container.resolveAll(WorkflowModelProvider)).toHaveLength(1);
        expect(container.resolveAll(ReviewModelProvider)).toHaveLength(1);
        expect(container.resolveAll(AssignmentModelProvider)).toHaveLength(1);
        expect(container.resolveAll(WorkflowSettingsModelProvider)).toHaveLength(1);
        expect(container.resolveAll(WorkflowSettingsRepository)).toHaveLength(1);
        expect(container.resolveAll(NotificationTransport)).toHaveLength(1);
        expect(container.resolveAll(ReviewRecipientReadFilter)).toHaveLength(1);
        expect(container.resolveAll(WorkflowsPermissions)).toHaveLength(1);
        expect(container.resolveAll(WorkflowEditorAccess)).toHaveLength(1);
        expect(container.resolveAll(CurrentUserTeams)).toHaveLength(1);
        expect(container.resolveAll(CurrentReviewViewer)).toHaveLength(1);
        expect(container.resolveAll(WorkflowBypassService)).toHaveLength(1);
        expect(container.resolveAll(ReviewTaskAbortService)).toHaveLength(1);
        expect(container.resolveAll(StepRunReachService)).toHaveLength(1);
        expect(
            container
                .resolveAll(TaskDefinition)
                .filter(item => item.id === STEP_RUN_TASK_DEFINITION_ID)
        ).toHaveLength(1);
        expect(
            container
                .resolveAll(TaskDefinition)
                .filter(item => item.id === REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID)
        ).toHaveLength(1);
    });

    it.each(["wbyWorkflow", "wbyWorkflowReview", "wbyWorkflowAssignment", "wbyWorkflowSettings"])(
        "resolves the %s model through GetModelUseCase",
        async modelId => {
            const { context } = await createContextHandler();

            const result = await context.container.resolve(GetModelUseCase).execute(modelId);

            expect(result.isOk()).toBe(true);
        }
    );

    it("does not register the old workflow state model", async () => {
        const { context } = await createContextHandler();

        const result = await context.container.resolve(GetModelUseCase).execute("wbyWorkflowState");

        expect(result.isFail()).toBe(true);
    });
});
