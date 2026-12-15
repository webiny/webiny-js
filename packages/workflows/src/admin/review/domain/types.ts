import type { ActorType } from "~/shared/review/ActorType.js";
import type { ReviewState } from "~/shared/review/ReviewState.js";
import type { StepState } from "~/shared/review/StepState.js";
import type { StepRunTaskStatus } from "~/shared/review/StepRunTaskStatus.js";

export interface ReviewActor {
    type: ActorType;
    id: string;
    displayName: string;
    identityType: string | null;
}

export interface ReviewStepAssignment {
    source: string;
    ruleId: string | null;
    reason: string | null;
    by: ReviewActor | null;
}

export interface ReviewAssignmentEntry {
    id: string;
    kind: "outcome" | "skip";
    userId: string | null;
    userDisplayName: string | null;
    assignedOn: string;
    source: string;
    ruleId: string | null;
    by: ReviewActor | null;
    reason: string | null;
}

export interface ReviewStepRun {
    taskId: string | null;
    startedOn: string;
    finishedOn: string | null;
    outcome: string | null;
    reason: string | null;
}

export interface ReviewAiIssue {
    fieldPath: string | null;
    severity: string;
    message: string;
    suggestion: string | null;
}

export interface ReviewCandidateTeam {
    id: string;
    name: string;
}

export interface ReviewStep {
    id: string;
    title: string;
    color: string;
    description: string | null;
    type: string;
    typeTitle: string | null;
    state: StepState;
    owner: ReviewActor | null;
    comment: string | null;
    pickedUserId: string | null;
    candidateTeamIds: string[];
    candidateTeams: ReviewCandidateTeam[];
    assignmentSource: string | null;
    assignment: ReviewStepAssignment | null;
    reachedOn: string | null;
    startedOn: string | null;
    finishedOn: string | null;
    taskId: string | null;
    runs: ReviewStepRun[];
    issues: ReviewAiIssue[];
    assignments: ReviewAssignmentEntry[] | null;
}

export interface ReviewTargetFolder {
    id: string;
    type: string;
}

export interface ReviewTargetAuthor {
    id: string;
    displayName: string;
}

export interface ReviewTargetContext {
    folder: ReviewTargetFolder | null;
    modelId: string;
    contentTypeName: string | null;
    title: string;
    author: ReviewTargetAuthor;
}

export interface Review {
    id: string;
    workflowId: string;
    namespace: string;
    targetId: string;
    targetRevisionId: string;
    title: string;
    isActive: boolean;
    state: ReviewState;
    currentStepId: string | null;
    currentStepType: string | null;
    currentOwnerId: string | null;
    currentStepState: StepState | null;
    currentCandidateTeamIds: string[];
    targetContext: ReviewTargetContext;
    workflowName: string;
    steps: ReviewStep[];
    createdBy: ReviewActor;
    cancelledBy: ReviewActor | null;
    overriddenBy: ReviewActor | null;
    overriddenOn: string | null;
    createdOn: string;
    savedOn: string;
    lastChangedOn: string;
}

export interface ReviewViewerFlags {
    canStart: boolean;
    canTakeOver: boolean;
    canApprove: boolean;
    canReject: boolean;
    canCancel: boolean;
    canReassign: boolean;
    canRestart: boolean;
}

export interface ReviewWithFlags {
    review: Review;
    flags: ReviewViewerFlags;
}

export interface ReviewWorkflowStep {
    id: string;
    title: string;
    color: string;
    description: string | null;
    type: string;
    typeTitle: string | null;
    allowManualPick: boolean;
    assignedAutomatically: boolean;
    candidateTeamNames: string[];
}

export interface ReviewWorkflow {
    id: string;
    name: string;
    namespaces: string[];
    steps: ReviewWorkflowStep[];
}

export interface ReviewTarget {
    namespace: string;
    targetRevisionId: string;
}

export interface StepCandidate {
    id: string;
    displayName: string;
    teamNames: string[];
    excluded: boolean;
    excludedReason: string | null;
}

export interface ReviewStepRunInfo {
    taskId: string;
    status: StepRunTaskStatus;
    startedOn: string | null;
    finishedOn: string | null;
    iterations: number;
    outcome: string | null;
    reason: string | null;
}

export interface ReviewListRow {
    namespace: string;
    reviewId: string;
    targetId: string;
    targetRevisionId: string;
    title: string;
    reviewState: ReviewState;
    stepId: string | null;
    stepTitle: string | null;
    stepColor: string | null;
    stepState: StepState | null;
    owner: ReviewActor | null;
    requester: ReviewActor;
    lastChangedOn: string;
    contentTypeId: string;
    contentTypeName: string | null;
    flags: ReviewViewerFlags;
}

export interface ReviewListMeta {
    cursor: string | null;
    hasMoreItems: boolean;
}

export interface SystemWorkflowValue {
    workflowId: string;
    reviewState: ReviewState;
    stepId: string | null;
    stepName: string | null;
    stepState: StepState | null;
}
