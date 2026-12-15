import type { ReviewListMeta } from "~/admin/review/domain/types.js";
import type { ActorType } from "~/shared/review/ActorType.js";
import type { ReviewState } from "~/shared/review/ReviewState.js";
import type { StepState } from "~/shared/review/StepState.js";

export interface ReviewActorDto {
    type: ActorType;
    id: string;
    displayName: string;
    identityType: string | null;
}

export interface ReviewStepAssignmentDto {
    source: string;
    ruleId: string | null;
    reason: string | null;
    by: ReviewActorDto | null;
}

export interface ReviewAssignmentEntryDto {
    id: string;
    kind: "outcome" | "skip";
    userId: string | null;
    userDisplayName: string | null;
    assignedOn: string;
    source: string;
    ruleId: string | null;
    by: ReviewActorDto | null;
    reason: string | null;
}

export interface ReviewStepRunDto {
    taskId: string | null;
    startedOn: string;
    finishedOn: string | null;
    outcome: string | null;
    reason: string | null;
}

export interface ReviewAiIssueDto {
    fieldPath: string | null;
    severity: string;
    message: string;
    suggestion: string | null;
}

export interface ReviewCandidateTeamDto {
    id: string;
    name: string;
}

export interface ReviewStepDto {
    id: string;
    title: string;
    color: string;
    description: string | null;
    type: string;
    // The registered step type's title; null when the API has no such type.
    typeTitle?: string | null;
    state: StepState;
    owner: ReviewActorDto | null;
    comment: string | null;
    pickedUserId: string | null;
    candidateTeamIds: string[];
    candidateTeams: ReviewCandidateTeamDto[];
    assignmentSource: string | null;
    assignment: ReviewStepAssignmentDto | null;
    reachedOn: string | null;
    startedOn: string | null;
    finishedOn: string | null;
    taskId: string | null;
    runs: ReviewStepRunDto[];
    issues: ReviewAiIssueDto[];
    // Only on a single review read (`REVIEW_ASSIGNMENT_FIELDS`); absent on lists.
    assignments?: ReviewAssignmentEntryDto[] | null;
}

export interface ReviewTargetFolderDto {
    id: string;
    type: string;
}

export interface ReviewTargetAuthorDto {
    id: string;
    displayName: string;
}

export interface ReviewTargetContextDto {
    folder: ReviewTargetFolderDto | null;
    modelId: string;
    // The content type's display name when the review was requested; null on older reviews.
    contentTypeName: string | null;
    title: string;
    author: ReviewTargetAuthorDto;
}

export interface ReviewWorkflowRefDto {
    name: string;
    models: string[];
}

export interface ReviewDto {
    id: string;
    workflowId: string;
    model: string;
    targetId: string;
    targetRevisionId: string;
    title: string;
    isActive: boolean;
    state: ReviewState;
    currentStepId: string | null;
    currentStepState: StepState | null;
    currentStepType: string | null;
    currentOwnerId: string | null;
    currentCandidateTeamIds: string[];
    targetContext: ReviewTargetContextDto;
    workflow: ReviewWorkflowRefDto;
    steps: ReviewStepDto[];
    createdBy: ReviewActorDto;
    cancelledBy: ReviewActorDto | null;
    overriddenBy: ReviewActorDto | null;
    overriddenOn: string | null;
    createdOn: string;
    savedOn: string;
    lastChangedOn: string;
}

export interface ViewerFlagsDto {
    canStart: boolean;
    canTakeOver: boolean;
    canApprove: boolean;
    canReject: boolean;
    canCancel: boolean;
    canReassign: boolean;
    canRestart: boolean;
}

export interface ReviewWithFlagsDto {
    review: ReviewDto;
    flags: ViewerFlagsDto;
}

export interface WorkflowStepDto {
    id: string;
    title: string;
    color: string;
    description: string | null;
    type: string;
    // The registered step type's title; null when the API has no such type.
    typeTitle?: string | null;
    // The step config (JSON); only `assignment.allowManualPick` and `assignment.strategy` of a review step are read. Readers without the editor permission get only those plus `teams`.
    config: unknown;
    // The teams of a review step by name, in the step's order; empty for every other step.
    candidateTeams?: ReviewCandidateTeamDto[] | null;
}

export interface WorkflowDto {
    id: string;
    name: string;
    // The namespaces the workflow binds (`cms.<modelId>`, `wb.page`).
    models: string[];
    steps: WorkflowStepDto[];
}

export interface StepCandidateDto {
    id: string;
    displayName: string;
    excluded: boolean;
    excludedReason: string | null;
    teams: string[];
}

export interface ReviewErrorDto {
    code: string | null;
    message: string | null;
    data: unknown;
}

export interface ReviewEnvelope<T> {
    data: T | null;
    error: ReviewErrorDto | null;
}

export interface ReviewListEnvelope {
    data: ReviewWithFlagsDto[] | null;
    meta: ReviewListMeta | null;
    error: ReviewErrorDto | null;
}

// A review list page as `ReviewGateway` returns it: the envelope without its error (R346).
export interface ReviewListResultDto {
    data: ReviewWithFlagsDto[];
    meta: ReviewListMeta | null;
}

export interface ReviewStepRunInfoDto {
    taskId: string;
    // The wire type is `String`; `mapStepRunInfo` narrows it to `StepRunTaskStatus`.
    status: string;
    startedOn: string | null;
    finishedOn: string | null;
    iterations: number;
    outcome: string | null;
    reason: string | null;
}

export interface BlockingReviewDto {
    reviewId: string;
    model: string;
    targetId: string;
    targetRevisionId: string;
    title: string;
    stepPosition: number;
    stepCount: number;
    stepName: string;
}
