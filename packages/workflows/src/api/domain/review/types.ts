import type { WorkflowStep } from "~/api/domain/workflow/types.js";
import type { AssignmentDecision } from "~/api/domain/assignment/types.js";
import type { AssignmentSource } from "~/api/domain/assignment/types.js";
import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";
import type { ActorType } from "~/shared/review/ActorType.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";
import type { ReviewState } from "~/shared/review/ReviewState.js";
import type { StepState } from "~/shared/review/StepState.js";

export interface Actor {
    type: ActorType;
    id: string;
    displayName: string;
    identityType?: string;
}

export interface ReviewStepAssignment {
    source: AssignmentSource;
    ruleId?: string;
    reason?: string;
    by?: Actor;
}

export type StepRunOutcome = "approved" | "rejected" | "failed" | "overridden";

export interface ReviewStepRun {
    taskId: string | null;
    startedOn: string;
    finishedOn: string | null;
    outcome: StepRunOutcome | null;
    reason: string | null;
}

export type AiIssueSeverity = "error" | "warning" | "info";

export interface AiIssue {
    fieldPath: string | null;
    severity: AiIssueSeverity;
    message: string;
    suggestion: string | null;
}

export interface ReviewStep extends WorkflowStep {
    state: StepState;
    owner: Actor | null;
    comment: string | null;
    pickedUserId: string | null;
    candidateTeamIds: string[];
    assignmentSource: AssignmentSource | null;
    assignment: ReviewStepAssignment | null;
    reachedOn: string | null;
    startedOn: string | null;
    finishedOn: string | null;
    taskId: string | null;
    runs: ReviewStepRun[];
    issues: AiIssue[];
}

export interface ReviewWorkflowSnapshot {
    name: string;
    models: string[];
}

export interface TargetContextFolder {
    id: string;
    type: string;
}

export interface TargetContextAuthor {
    id: string;
    displayName: string;
}

export interface TargetContext {
    folder: TargetContextFolder | null;
    modelId: string;
    title: string;
    contentTypeName: string | null;
    author: TargetContextAuthor;
}

export interface ReviewData {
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
    targetContext: TargetContext;
    workflow: ReviewWorkflowSnapshot;
    steps: ReviewStep[];
    createdBy: Actor;
    cancelledBy?: Actor | null;
    overriddenBy?: Actor | null;
    overriddenOn?: string | null;
    createdOn: string;
    savedOn: string;
    lastChangedOn: string;
}

export interface ReviewPick {
    stepId: string;
    userId: string;
}

export interface StepAssignmentResolution {
    owner: Actor | null;
    candidateTeamIds: string[];
    assignment: ReviewStepAssignment;
    records: AssignmentDecision[];
}

export interface ReviewPermissionViewer {
    actor: Actor;
    permissions: WorkflowsPermissionSet;
}

export interface ReviewViewer extends ReviewPermissionViewer {
    teamIds: string[];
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

export interface ReviewTargetAccess {
    canRead: boolean;
}

export interface ReviewWithViewerFlags {
    review: ReviewData;
    flags: ReviewViewerFlags;
}

export interface ReviewListWhere {
    titleContains?: string | null;
    state?: ReviewListState | null;
}

export interface ReviewListReadFilter {
    models: string[];
    ownOnlyModels: string[];
    authorId: string;
    deniedFolderIds: string[];
}

export interface ReviewListMeta {
    cursor: string | null;
    hasMoreItems: boolean;
}

export interface StepRunTaskIdentity {
    id: string;
    createdById: string;
}

export interface ReviewListMatchParams {
    scope: ReviewListScope;
    viewerUserId: string;
    viewerTeamIds: string[];
    viewerCanReassign: boolean;
    models: string[];
    where: ReviewListWhere;
}
