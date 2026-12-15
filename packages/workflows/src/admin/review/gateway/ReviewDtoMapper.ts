import type { BlockingReviewDto } from "./dto.js";
import type { ReviewActorDto } from "./dto.js";
import type { ReviewAssignmentEntryDto } from "./dto.js";
import type { ReviewDto } from "./dto.js";
import type { ReviewStepAssignmentDto } from "./dto.js";
import type { ReviewStepDto } from "./dto.js";
import type { ReviewStepRunInfoDto } from "./dto.js";
import type { ReviewWithFlagsDto } from "./dto.js";
import type { StepCandidateDto } from "./dto.js";
import type { WorkflowDto } from "./dto.js";
import type { WorkflowStepDto } from "./dto.js";
import type { Review } from "~/admin/review/domain/types.js";
import type { ReviewActor } from "~/admin/review/domain/types.js";
import type { ReviewAssignmentEntry } from "~/admin/review/domain/types.js";
import type { ReviewStep } from "~/admin/review/domain/types.js";
import type { ReviewStepAssignment } from "~/admin/review/domain/types.js";
import type { ReviewStepRunInfo } from "~/admin/review/domain/types.js";
import type { ReviewWithFlags } from "~/admin/review/domain/types.js";
import type { ReviewWorkflow } from "~/admin/review/domain/types.js";
import type { ReviewWorkflowStep } from "~/admin/review/domain/types.js";
import type { StepCandidate } from "~/admin/review/domain/types.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";
import { StepRunTaskStatus } from "~/shared/review/StepRunTaskStatus.js";

const REVIEW_STEP_TYPE = "review";

export class ReviewDtoMapper {
    static reviewWithFlags(dto: ReviewWithFlagsDto): ReviewWithFlags {
        return {
            review: ReviewDtoMapper.review(dto.review),
            flags: {
                canStart: dto.flags.canStart,
                canTakeOver: dto.flags.canTakeOver,
                canApprove: dto.flags.canApprove,
                canReject: dto.flags.canReject,
                canCancel: dto.flags.canCancel,
                canReassign: dto.flags.canReassign,
                canRestart: dto.flags.canRestart
            }
        };
    }

    /*
     * Maps a `WorkflowsReview` to the domain `Review`: `model` becomes `namespace`, `workflow.name`
     * becomes `workflowName`. Pure.
     */
    static review(dto: ReviewDto): Review {
        const folder = dto.targetContext.folder;
        return {
            id: dto.id,
            workflowId: dto.workflowId,
            namespace: dto.model,
            targetId: dto.targetId,
            targetRevisionId: dto.targetRevisionId,
            title: dto.title,
            isActive: dto.isActive,
            state: dto.state,
            currentStepId: dto.currentStepId ?? null,
            currentStepType: dto.currentStepType ?? null,
            currentOwnerId: dto.currentOwnerId ?? null,
            currentStepState: dto.currentStepState ?? null,
            currentCandidateTeamIds: dto.currentCandidateTeamIds ?? [],
            targetContext: {
                folder: folder ? { id: folder.id, type: folder.type } : null,
                modelId: dto.targetContext.modelId,
                contentTypeName: dto.targetContext.contentTypeName ?? null,
                title: dto.targetContext.title,
                author: {
                    id: dto.targetContext.author.id,
                    displayName: dto.targetContext.author.displayName
                }
            },
            workflowName: dto.workflow.name,
            steps: dto.steps.map(ReviewDtoMapper.step),
            createdBy: ReviewDtoMapper.actor(dto.createdBy),
            cancelledBy: ReviewDtoMapper.optionalActor(dto.cancelledBy),
            overriddenBy: ReviewDtoMapper.optionalActor(dto.overriddenBy),
            overriddenOn: dto.overriddenOn ?? null,
            createdOn: dto.createdOn,
            savedOn: dto.savedOn,
            lastChangedOn: dto.lastChangedOn
        };
    }

    static stepCandidate(dto: StepCandidateDto): StepCandidate {
        return {
            id: dto.id,
            displayName: dto.displayName,
            teamNames: dto.teams,
            excluded: dto.excluded,
            excludedReason: dto.excludedReason ?? null
        };
    }

    // Maps a `WorkflowsBlockingReview` (R265): the review in progress that blocks a bulk trash.
    static blockingReview(dto: BlockingReviewDto): WorkflowBlockingReview {
        return {
            reviewId: dto.reviewId,
            model: dto.model,
            targetId: dto.targetId,
            targetRevisionId: dto.targetRevisionId,
            title: dto.title,
            stepPosition: dto.stepPosition,
            stepCount: dto.stepCount,
            stepName: dto.stepName
        };
    }

    /*
     * Maps a `WorkflowsStepRunInfo` (R257). The server maps its task statuses itself, so a status
     * outside the union means the two sides disagree: this throws instead of showing a wrong status.
     */
    static stepRunInfo(dto: ReviewStepRunInfoDto): ReviewStepRunInfo {
        return {
            taskId: dto.taskId,
            status: ReviewDtoMapper.stepRunStatus(dto.status),
            startedOn: dto.startedOn ?? null,
            finishedOn: dto.finishedOn ?? null,
            iterations: dto.iterations,
            outcome: dto.outcome ?? null,
            reason: dto.reason ?? null
        };
    }

    // Maps a `WorkflowsWorkflow`: `models` (the bound namespaces) becomes `namespaces`.
    static workflow(dto: WorkflowDto): ReviewWorkflow {
        return {
            id: dto.id,
            name: dto.name,
            namespaces: dto.models,
            steps: dto.steps.map(ReviewDtoMapper.workflowStep)
        };
    }

    private static actor(dto: ReviewActorDto): ReviewActor {
        return {
            type: dto.type,
            id: dto.id,
            displayName: dto.displayName,
            identityType: dto.identityType ?? null
        };
    }

    private static optionalActor(dto: ReviewActorDto | null | undefined): ReviewActor | null {
        return dto ? ReviewDtoMapper.actor(dto) : null;
    }

    private static assignment(
        dto: ReviewStepAssignmentDto | null | undefined
    ): ReviewStepAssignment | null {
        if (!dto) {
            return null;
        }
        return {
            source: dto.source,
            ruleId: dto.ruleId ?? null,
            reason: dto.reason ?? null,
            by: ReviewDtoMapper.optionalActor(dto.by)
        };
    }

    private static assignmentEntry(dto: ReviewAssignmentEntryDto): ReviewAssignmentEntry {
        return {
            id: dto.id,
            kind: dto.kind,
            userId: dto.userId ?? null,
            userDisplayName: dto.userDisplayName ?? null,
            assignedOn: dto.assignedOn,
            source: dto.source,
            ruleId: dto.ruleId ?? null,
            by: ReviewDtoMapper.optionalActor(dto.by),
            reason: dto.reason ?? null
        };
    }

    private static step(dto: ReviewStepDto): ReviewStep {
        return {
            id: dto.id,
            title: dto.title,
            color: dto.color,
            description: dto.description ?? null,
            type: dto.type,
            typeTitle: dto.typeTitle ?? null,
            state: dto.state,
            owner: ReviewDtoMapper.optionalActor(dto.owner),
            comment: dto.comment ?? null,
            pickedUserId: dto.pickedUserId ?? null,
            candidateTeamIds: dto.candidateTeamIds ?? [],
            candidateTeams: (dto.candidateTeams ?? []).map(team => ({
                id: team.id,
                name: team.name
            })),
            assignmentSource: dto.assignmentSource ?? null,
            assignment: ReviewDtoMapper.assignment(dto.assignment),
            reachedOn: dto.reachedOn ?? null,
            startedOn: dto.startedOn ?? null,
            finishedOn: dto.finishedOn ?? null,
            taskId: dto.taskId ?? null,
            runs: (dto.runs ?? []).map(run => ({
                taskId: run.taskId ?? null,
                startedOn: run.startedOn,
                finishedOn: run.finishedOn ?? null,
                outcome: run.outcome ?? null,
                reason: run.reason ?? null
            })),
            issues: (dto.issues ?? []).map(issue => ({
                fieldPath: issue.fieldPath ?? null,
                severity: issue.severity,
                message: issue.message,
                suggestion: issue.suggestion ?? null
            })),
            assignments: dto.assignments
                ? dto.assignments.map(ReviewDtoMapper.assignmentEntry)
                : null
        };
    }

    private static stepRunStatus(value: string): StepRunTaskStatus {
        if (value === StepRunTaskStatus.Pending) {
            return StepRunTaskStatus.Pending;
        }
        if (value === StepRunTaskStatus.Running) {
            return StepRunTaskStatus.Running;
        }
        if (value === StepRunTaskStatus.Done) {
            return StepRunTaskStatus.Done;
        }
        if (value === StepRunTaskStatus.Failed) {
            return StepRunTaskStatus.Failed;
        }
        if (value === StepRunTaskStatus.Aborted) {
            return StepRunTaskStatus.Aborted;
        }
        throw new Error(`Unknown step run status: ${value}.`);
    }

    private static workflowStep(dto: WorkflowStepDto): ReviewWorkflowStep {
        return {
            id: dto.id,
            title: dto.title,
            color: dto.color,
            description: dto.description ?? null,
            type: dto.type,
            typeTitle: dto.typeTitle ?? null,
            allowManualPick: ReviewDtoMapper.readAllowManualPick(dto.type, dto.config),
            assignedAutomatically: ReviewDtoMapper.readAssignedAutomatically(dto.type, dto.config),
            candidateTeamNames: (dto.candidateTeams ?? []).map(team => team.name)
        };
    }

    private static readAssignment(type: string, config: unknown): object | null {
        if (type !== REVIEW_STEP_TYPE) {
            return null;
        }
        if (typeof config !== "object" || config === null || !("assignment" in config)) {
            return null;
        }
        const assignment = config.assignment;
        if (typeof assignment !== "object" || assignment === null) {
            return null;
        }
        return assignment;
    }

    /*
     * Mirror of `canPickReviewer` in api-workflows: a manual pick is possible for a review step whose
     * config sets `assignment.allowManualPick` to `true` (R218).
     */
    private static readAllowManualPick(type: string, config: unknown): boolean {
        const assignment = ReviewDtoMapper.readAssignment(type, config);
        if (!assignment || !("allowManualPick" in assignment)) {
            return false;
        }
        return assignment.allowManualPick === true;
    }

    /*
     * A review step whose `assignment.strategy` is anything but `none` (`roundRobin`, `leastLoaded`)
     * picks its reviewer itself (R246); a missing or unreadable config is not automatic.
     */
    private static readAssignedAutomatically(type: string, config: unknown): boolean {
        const assignment = ReviewDtoMapper.readAssignment(type, config);
        if (!assignment || !("strategy" in assignment)) {
            return false;
        }
        return typeof assignment.strategy === "string" && assignment.strategy !== "none";
    }
}
