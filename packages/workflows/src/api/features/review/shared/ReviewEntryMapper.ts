import { parseIdentifier } from "@webiny/utils";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { WorkflowStepNotification } from "~/api/domain/workflow/types.js";
import type { AssignmentSource } from "~/api/domain/assignment/types.js";
import type { AiIssue } from "~/api/domain/review/types.js";
import type { AiIssueSeverity } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewStep } from "~/api/domain/review/types.js";
import type { ReviewStepAssignment } from "~/api/domain/review/types.js";
import type { StepRunOutcome } from "~/api/domain/review/types.js";
import type { TargetContextAuthor } from "~/api/domain/review/types.js";
import type { TargetContextFolder } from "~/api/domain/review/types.js";
import { ActorEntryMapper } from "~/api/features/shared/ActorEntryMapper.js";
import { type ActorEntryValues } from "~/api/features/shared/ActorEntryMapper.js";
import { ReviewTitleSortKey } from "./ReviewTitleSortKey.js";
import type { ReviewState } from "~/shared/review/ReviewState.js";
import type { StepState } from "~/shared/review/StepState.js";

export interface ReviewEntryStepAssignment {
    source: string;
    ruleId: string | null;
    reason: string | null;
    by: ActorEntryValues | null;
}

export interface ReviewEntryStepRun {
    taskId: string | null;
    startedOn: string | Date | null;
    finishedOn: string | Date | null;
    outcome: string | null;
    reason: string | null;
}

export interface ReviewEntryStepIssue {
    fieldPath: string | null;
    severity: string;
    message: string;
    suggestion: string | null;
}

export interface ReviewEntryStep {
    id: string;
    title: string;
    color: string | null;
    description: string | null;
    type: string;
    notifications: WorkflowStepNotification[] | null;
    config: unknown;
    state: string;
    owner: ActorEntryValues | null;
    comment: string | null;
    pickedUserId: string | null;
    candidateTeamIds: string[] | null;
    assignmentSource: string | null;
    assignment: ReviewEntryStepAssignment | null;
    reachedOn: string | Date | null;
    startedOn: string | Date | null;
    finishedOn: string | Date | null;
    taskId: string | null;
    runs: ReviewEntryStepRun[] | null;
    issues: ReviewEntryStepIssue[] | null;
}

export interface ReviewEntryTargetContext {
    folder: TargetContextFolder | null;
    modelId: string;
    title: string;
    contentTypeName?: string | null;
    author: TargetContextAuthor | null;
}

export interface ReviewEntryWorkflow {
    name: string;
    models: string[] | null;
}

export interface ReviewEntryValues {
    workflowId: string;
    model: string;
    targetId: string;
    targetRevisionId: string;
    title: string;
    titleSortKey?: string | null;
    isActive: boolean;
    state: string;
    currentStepId: string | null;
    currentStepState: string | null;
    currentStepType: string | null;
    currentOwnerId: string | null;
    currentCandidateTeamIds: string[] | null;
    targetContext: ReviewEntryTargetContext | null;
    workflow: ReviewEntryWorkflow | null;
    steps: ReviewEntryStep[] | null;
    requester: ActorEntryValues | null;
    cancelledBy?: ActorEntryValues | null;
    overriddenBy?: ActorEntryValues | null;
    overriddenOn?: string | Date | null;
    lastChangedOn: string | Date | null;
}

export class ReviewEntryMapper {
    public static toValues(review: ReviewData): ReviewEntryValues {
        let overriddenBy: ReviewEntryValues["overriddenBy"] = null;
        if (review.overriddenBy) {
            overriddenBy = ActorEntryMapper.toEntry(review.overriddenBy);
        }
        return {
            workflowId: review.workflowId,
            model: review.model,
            targetId: review.targetId,
            targetRevisionId: review.targetRevisionId,
            title: review.title,
            titleSortKey: ReviewTitleSortKey.from(review.title).toString(),
            isActive: review.isActive,
            state: review.state,
            currentStepId: review.currentStepId,
            currentStepState: review.currentStepState,
            currentStepType: review.currentStepType,
            currentOwnerId: review.currentOwnerId,
            currentCandidateTeamIds: [...review.currentCandidateTeamIds],
            targetContext: {
                folder: review.targetContext.folder ? { ...review.targetContext.folder } : null,
                modelId: review.targetContext.modelId,
                title: review.targetContext.title,
                contentTypeName: review.targetContext.contentTypeName,
                author: { ...review.targetContext.author }
            },
            workflow: {
                name: review.workflow.name,
                models: [...review.workflow.models]
            },
            steps: review.steps.map(step => ReviewEntryMapper.stepToEntry(step)),
            requester: ActorEntryMapper.toEntry(review.createdBy),
            cancelledBy: review.cancelledBy ? ActorEntryMapper.toEntry(review.cancelledBy) : null,
            overriddenBy,
            overriddenOn: review.overriddenOn ?? null,
            lastChangedOn: review.lastChangedOn
        };
    }

    public static fromEntry(entry: CmsEntry<ReviewEntryValues>): ReviewData {
        const { id } = parseIdentifier(entry.id);
        const values = entry.values;
        const folder = values.targetContext?.folder;
        return {
            id,
            workflowId: values.workflowId,
            model: values.model,
            targetId: values.targetId,
            targetRevisionId: values.targetRevisionId,
            title: values.title,
            isActive: values.isActive === true,
            state: values.state as ReviewState,
            currentStepId: values.currentStepId ?? null,
            currentStepState: (values.currentStepState ?? null) as StepState | null,
            currentStepType: values.currentStepType ?? null,
            currentOwnerId: values.currentOwnerId ?? null,
            currentCandidateTeamIds: values.currentCandidateTeamIds ?? [],
            targetContext: {
                folder: folder?.id ? { id: folder.id, type: folder.type } : null,
                modelId: values.targetContext?.modelId ?? "",
                title: values.targetContext?.title ?? "",
                contentTypeName: values.targetContext?.contentTypeName || null,
                author: {
                    id: values.targetContext?.author?.id ?? "",
                    displayName: values.targetContext?.author?.displayName ?? ""
                }
            },
            workflow: {
                name: values.workflow?.name ?? "",
                models: values.workflow?.models ?? []
            },
            steps: (values.steps ?? []).map(step => ReviewEntryMapper.stepFromEntry(step)),
            createdBy: ActorEntryMapper.fromEntry(values.requester) ?? {
                type: "user",
                id: "",
                displayName: ""
            },
            cancelledBy: ActorEntryMapper.fromEntry(values.cancelledBy),
            overriddenBy: ActorEntryMapper.fromEntry(values.overriddenBy),
            overriddenOn: ReviewEntryMapper.toIsoString(values.overriddenOn),
            createdOn: entry.createdOn,
            savedOn: entry.savedOn,
            lastChangedOn: ReviewEntryMapper.toIsoString(values.lastChangedOn) ?? entry.savedOn
        };
    }

    private static stepToEntry(step: ReviewStep): ReviewEntryStep {
        let assignment: ReviewEntryStep["assignment"] = null;
        if (step.assignment) {
            assignment = {
                source: step.assignment.source,
                ruleId: step.assignment.ruleId ?? null,
                reason: step.assignment.reason || null,
                by: step.assignment.by ? ActorEntryMapper.toEntry(step.assignment.by) : null
            };
        }
        return {
            id: step.id,
            title: step.title,
            color: step.color,
            description: step.description ?? null,
            type: step.type,
            notifications: step.notifications.map(notification => ({ id: notification.id })),
            config: step.config,
            state: step.state,
            owner: step.owner ? ActorEntryMapper.toEntry(step.owner) : null,
            comment: step.comment,
            pickedUserId: step.pickedUserId,
            candidateTeamIds: [...step.candidateTeamIds],
            assignmentSource: step.assignmentSource,
            assignment,
            reachedOn: step.reachedOn,
            startedOn: step.startedOn,
            finishedOn: step.finishedOn,
            taskId: step.taskId,
            runs: step.runs.map(run => ({
                taskId: run.taskId,
                startedOn: run.startedOn,
                finishedOn: run.finishedOn,
                outcome: run.outcome,
                reason: run.reason
            })),
            issues: step.issues.map((issue: AiIssue) => ({
                fieldPath: issue.fieldPath,
                severity: issue.severity,
                message: issue.message,
                suggestion: issue.suggestion
            }))
        };
    }

    private static stepFromEntry(step: ReviewEntryStep): ReviewStep {
        const description: Pick<ReviewStep, "description"> = {};
        if (step.description) {
            description.description = step.description;
        }
        return {
            id: step.id,
            title: step.title,
            color: step.color ?? "",
            ...description,
            type: step.type,
            notifications: (step.notifications ?? []).map(notification => ({
                id: notification.id
            })),
            config: step.config ?? null,
            state: step.state as StepState,
            owner: ActorEntryMapper.fromEntry(step.owner),
            comment: step.comment || null,
            pickedUserId: step.pickedUserId ?? null,
            candidateTeamIds: step.candidateTeamIds ?? [],
            assignmentSource: (step.assignmentSource as AssignmentSource | null) ?? null,
            assignment: ReviewEntryMapper.assignmentFromEntry(step.assignment),
            reachedOn: ReviewEntryMapper.toIsoString(step.reachedOn),
            startedOn: ReviewEntryMapper.toIsoString(step.startedOn),
            finishedOn: ReviewEntryMapper.toIsoString(step.finishedOn),
            taskId: step.taskId || null,
            runs: (step.runs ?? []).map(run => ({
                taskId: run.taskId || null,
                startedOn: ReviewEntryMapper.toIsoString(run.startedOn) ?? "",
                finishedOn: ReviewEntryMapper.toIsoString(run.finishedOn),
                outcome: (run.outcome as StepRunOutcome | null) || null,
                reason: run.reason || null
            })),
            issues: (step.issues ?? []).map((issue): AiIssue => ({
                fieldPath: issue.fieldPath || null,
                severity: issue.severity as AiIssueSeverity,
                message: issue.message ?? "",
                suggestion: issue.suggestion || null
            }))
        };
    }

    private static assignmentFromEntry(
        value: ReviewEntryStepAssignment | null | undefined
    ): ReviewStepAssignment | null {
        if (!value?.source) {
            return null;
        }
        const by = ActorEntryMapper.fromEntry(value.by);
        const assignment: ReviewStepAssignment = { source: value.source as AssignmentSource };
        if (value.ruleId) {
            assignment.ruleId = value.ruleId;
        }
        if (value.reason) {
            assignment.reason = value.reason;
        }
        if (by) {
            assignment.by = by;
        }
        return assignment;
    }

    private static toIsoString(value: unknown): string | null {
        if (value instanceof Date) {
            return value.toISOString();
        }
        if (typeof value === "string" && value.length > 0) {
            return value;
        }
        return null;
    }
}
