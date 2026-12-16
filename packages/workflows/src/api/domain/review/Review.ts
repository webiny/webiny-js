import { ReviewStepConfigReader } from "~/api/domain/workflow/ReviewStepConfigReader.js";
import { Result } from "@webiny/feature/api";
import type { Workflow } from "~/api/domain/workflow/types.js";
import type { Actor } from "./types.js";
import type { AiIssue } from "./types.js";
import type { ReviewData } from "./types.js";
import type { ReviewPick } from "./types.js";
import type { ReviewStep } from "./types.js";
import type { StepAssignmentResolution } from "./types.js";
import type { StepRunTaskIdentity } from "./types.js";
import type { TargetContext } from "./types.js";
import type { ReviewFact } from "./facts.js";
import { ReviewActorNotUserError } from "./errors.js";
import { ReviewAlreadyOwnerError } from "./errors.js";
import { ReviewInvalidStateError } from "./errors.js";
import { ReviewNotCandidateError } from "./errors.js";
import { ReviewNotOwnerError } from "./errors.js";
import { ReviewRequesterCannotReviewError } from "./errors.js";
import { ReviewStepNotCurrentError } from "./errors.js";
import { ReviewStepNotReassignableError } from "./errors.js";
import { ReviewStepNotTakeableError } from "./errors.js";
import { ReviewValidationError } from "./errors.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REJECT_COMMENT_MIN_LENGTH } from "~/shared/review/constants.js";
import type { ReviewSystemWorkflow } from "~/shared/review/ReviewSystemWorkflow.js";
import type { StepState } from "~/shared/review/StepState.js";
import { SystemWorkflow } from "~/shared/review/SystemWorkflow.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";
import type { ReviewTransitionName } from "~/shared/review/ReviewTransitionName.js";

const REQUESTER_OWNER_REASON =
    "The resolved owner is the requester, who cannot review their own content.";

export interface ReviewRequestParams {
    id: string;
    workflow: Workflow;
    model: string;
    targetId: string;
    targetRevisionId: string;
    title: string;
    targetContext: TargetContext;
    picks: ReviewPick[];
    requester: Actor;
    now: string;
}

export interface ReviewReachParams {
    resolution: StepAssignmentResolution;
    actor: Actor;
    now: string;
}

export interface ReviewStepParams {
    stepId: string;
}

export interface ReviewActorCheckParams extends ReviewStepParams {
    actor: Actor;
    actorTeamIds: string[];
}

export interface ReviewActorParams extends ReviewActorCheckParams {
    now: string;
}

export interface ReviewTakeOverParams extends ReviewActorParams {
    notifyPreviousOwner?: boolean;
}

export interface ReviewDecisionParams extends ReviewActorParams {
    comment: string | null;
    issues?: AiIssue[];
}

export interface ReviewCancelParams {
    actor: Actor;
    now: string;
    reason?: string | null;
}

export interface ReviewOverrideParams {
    actor: Actor;
    now: string;
}

export interface ReviewReassignToCheckParams extends ReviewStepParams {
    userId: string;
}

export interface ReviewReassignParams extends ReviewStepParams {
    actor: Actor;
    owner: Actor;
    now: string;
}

export interface ReviewReachRunParams {
    actor: Actor;
    owner: Actor;
    taskId: string | null;
    now: string;
}

export interface ReviewFailParams extends ReviewStepParams {
    reason: string;
    now: string;
}

export interface ReviewRestartParams extends ReviewStepParams {
    actor: Actor;
    now: string;
}

export interface ReviewTargetFolderParams {
    id: string | null;
    type: string;
}

interface ReviewHeldStep {
    step: ReviewStep;
    owner: Actor;
}

export type ReviewReviewerError =
    | ReviewInvalidStateError
    | ReviewStepNotCurrentError
    | ReviewActorNotUserError
    | ReviewRequesterCannotReviewError
    | ReviewNotCandidateError;

export type ReviewTakeOverError =
    | ReviewReviewerError
    | ReviewAlreadyOwnerError
    | ReviewStepNotTakeableError;

export type ReviewDecisionError =
    | ReviewInvalidStateError
    | ReviewStepNotCurrentError
    | ReviewNotOwnerError
    | ReviewNotCandidateError;

export type ReviewRejectError = ReviewDecisionError | ReviewValidationError;

export type ReviewReassignError =
    | ReviewInvalidStateError
    | ReviewStepNotCurrentError
    | ReviewStepNotReassignableError;

export type ReviewReassignCheckError = ReviewReassignError | ReviewAlreadyOwnerError;

export type ReviewReassignTransitionError =
    | ReviewReassignCheckError
    | ReviewRequesterCannotReviewError;

export type ReviewFailError = ReviewInvalidStateError | ReviewStepNotCurrentError;

export type ReviewRestartError = ReviewInvalidStateError | ReviewStepNotCurrentError;

export class Review {
    private readonly facts: ReviewFact[] = [];

    private constructor(private readonly data: ReviewData) {}

    public static fromData(data: ReviewData): Review {
        return new Review(structuredClone(data));
    }

    public static request(params: ReviewRequestParams): Result<Review, ReviewValidationError> {
        if (!params.workflow.models.includes(params.model)) {
            return Result.fail(
                new ReviewValidationError(
                    `The workflow "${params.workflow.name}" is not bound to the model "${params.model}".`
                )
            );
        }
        if (params.workflow.steps.length === 0) {
            return Result.fail(
                new ReviewValidationError(`The workflow "${params.workflow.name}" has no steps.`)
            );
        }

        const picks = new Map<string, string>();
        for (const pick of params.picks) {
            const step = params.workflow.steps.find(item => item.id === pick.stepId);
            if (!step) {
                return Result.fail(
                    new ReviewValidationError(
                        `Step "${pick.stepId}" does not exist in workflow "${params.workflow.name}".`
                    )
                );
            }
            if (!ReviewStepConfigReader.allowsReviewerPick(step)) {
                return Result.fail(
                    new ReviewValidationError(
                        `Step "${step.title}" does not allow picking a reviewer.`
                    )
                );
            }
            if (picks.has(step.id)) {
                return Result.fail(
                    new ReviewValidationError(`Step "${step.title}" has more than one pick.`)
                );
            }
            picks.set(step.id, pick.userId);
        }

        const steps = params.workflow.steps.map((step): ReviewStep => ({
            ...structuredClone(step),
            state: "pending",
            owner: null,
            comment: null,
            pickedUserId: picks.get(step.id) ?? null,
            candidateTeamIds: [],
            assignmentSource: null,
            assignment: null,
            reachedOn: null,
            startedOn: null,
            finishedOn: null,
            taskId: null,
            runs: [],
            issues: []
        }));

        const review = new Review({
            id: params.id,
            workflowId: params.workflow.id,
            model: params.model,
            targetId: params.targetId,
            targetRevisionId: params.targetRevisionId,
            title: params.title.trim() || params.targetId,
            isActive: true,
            state: "inProgress",
            currentStepId: null,
            currentStepState: null,
            currentStepType: null,
            currentOwnerId: null,
            currentCandidateTeamIds: [],
            targetContext: structuredClone(params.targetContext),
            workflow: {
                name: params.workflow.name,
                models: [...params.workflow.models]
            },
            steps,
            createdBy: { ...params.requester },
            cancelledBy: null,
            overriddenBy: null,
            overriddenOn: null,
            createdOn: params.now,
            savedOn: params.now,
            lastChangedOn: params.now
        });
        review.facts.push({
            type: "requested",
            occurredOn: params.now,
            actor: { ...params.requester }
        });
        return Result.ok(review);
    }

    public get id(): string {
        return this.data.id;
    }

    public get actionableStepId(): string | null {
        return this.findCurrentStep()?.id ?? null;
    }

    public toData(): ReviewData {
        return structuredClone(this.data);
    }

    public isRequestedBy(actor: Actor): boolean {
        return actor.type === "user" && actor.id === this.data.createdBy.id;
    }

    public hasStepOwnedBy(userId: string): boolean {
        return this.data.steps.some(
            step => step.owner?.type === "user" && step.owner.id === userId
        );
    }

    public toBlockingReview(): WorkflowBlockingReview {
        const review = this.data;
        const index = review.steps.findIndex(step => step.id === review.currentStepId);
        const position = index === -1 ? 1 : index + 1;
        const step = review.steps[position - 1];
        return {
            reviewId: review.id,
            model: review.model,
            targetId: review.targetId,
            targetRevisionId: review.targetRevisionId,
            title: review.title,
            stepPosition: position,
            stepCount: review.steps.length,
            stepName: step?.title ?? ""
        };
    }

    public staleStepRunReason(stepId: string, task: StepRunTaskIdentity): string | null {
        const review = this.data;
        if (!review.isActive) {
            return "The review is not active.";
        }
        if (review.state !== "inProgress") {
            return "The review is not in progress.";
        }
        if (review.currentStepId !== stepId) {
            return "The step is not the current step.";
        }
        const step = review.steps.find(item => item.id === stepId);
        if (!step || step.state !== "inReview") {
            return "The step is not in review.";
        }
        if (step.taskId !== task.id) {
            return "The step does not belong to this task.";
        }
        if (task.createdById !== review.createdBy.id) {
            return "The task was not created by the requester.";
        }
        return null;
    }

    public getRunningTaskId(): string | null {
        const step = this.findCurrentStep();
        if (!step || step.state !== "inReview") {
            return null;
        }
        return step.taskId;
    }

    public getTaskIds(): string[] {
        const taskIds: string[] = [];
        for (const step of this.data.steps) {
            for (const run of step.runs) {
                if (run.taskId) {
                    taskIds.push(run.taskId);
                }
            }
            if (step.taskId) {
                taskIds.push(step.taskId);
            }
        }
        return taskIds;
    }

    public getStepToReach(): ReviewStep | null {
        if (this.data.state !== "inProgress") {
            return null;
        }
        const step = this.findCurrentStep();
        if (!step || step.state !== "pending") {
            return null;
        }
        return structuredClone(step);
    }

    public reach(params: ReviewReachParams): Result<void, ReviewInvalidStateError> {
        const current = this.getCurrentStepIn("reach", "pending");
        if (current.isFail()) {
            return Result.fail(current.error);
        }
        const step = current.value;
        if (step.type !== REVIEW_STEP_TYPE) {
            return Result.fail(this.createInvalidStateError("reach", step));
        }
        const resolution = this.withoutRequesterOwner(params.resolution);

        step.candidateTeamIds = [...resolution.candidateTeamIds];
        step.assignment = structuredClone(resolution.assignment);
        step.assignmentSource = resolution.assignment.source;
        step.reachedOn = params.now;
        if (resolution.owner) {
            step.owner = { ...resolution.owner };
            step.state = "inReview";
            step.startedOn = params.now;
        } else {
            step.owner = null;
            step.state = "awaiting";
        }

        this.facts.push({
            type: "stepReached",
            occurredOn: params.now,
            actor: { ...params.actor },
            owner: step.owner ? { ...step.owner } : null,
            change: { stepId: step.id, fromState: "pending", toState: step.state },
            assignment: structuredClone(resolution.assignment),
            taskId: null,
            records: structuredClone(resolution.records)
        });
        return Result.ok();
    }

    public reachRun(params: ReviewReachRunParams): Result<void, ReviewInvalidStateError> {
        const current = this.getCurrentStepIn("reach", "pending");
        if (current.isFail()) {
            return Result.fail(current.error);
        }
        const step = current.value;
        if (step.type === REVIEW_STEP_TYPE) {
            return Result.fail(this.createInvalidStateError("reach", step));
        }

        step.candidateTeamIds = [];
        step.assignment = null;
        step.assignmentSource = null;
        step.owner = { ...params.owner };
        step.state = "inReview";
        step.reachedOn = params.now;
        step.startedOn = params.now;
        step.taskId = params.taskId;

        this.facts.push({
            type: "stepReached",
            occurredOn: params.now,
            actor: { ...params.actor },
            owner: { ...params.owner },
            change: { stepId: step.id, fromState: "pending", toState: "inReview" },
            assignment: null,
            taskId: params.taskId,
            records: []
        });
        return Result.ok();
    }

    public checkStart(params: ReviewActorCheckParams): Result<void, ReviewReviewerError> {
        return Review.toCheck(this.guardStart(params));
    }

    public start(params: ReviewActorParams): Result<void, ReviewReviewerError> {
        const guard = this.guardStart(params);
        if (guard.isFail()) {
            return Result.fail(guard.error);
        }
        const step = guard.value;

        step.owner = { ...params.actor };
        step.state = "inReview";
        step.startedOn = params.now;
        step.assignmentSource = "poolStart";
        step.assignment = { source: "poolStart" };

        this.facts.push({
            type: "stepStarted",
            occurredOn: params.now,
            actor: { ...params.actor },
            change: { stepId: step.id, fromState: "awaiting", toState: "inReview" },
            records: [
                {
                    kind: "outcome",
                    userId: params.actor.id,
                    source: "poolStart",
                    ruleId: null,
                    by: null,
                    reason: null
                }
            ]
        });
        return Result.ok();
    }

    public checkTakeOver(params: ReviewActorCheckParams): Result<void, ReviewTakeOverError> {
        return Review.toCheck(this.guardTakeOver(params));
    }

    public takeOver(params: ReviewTakeOverParams): Result<void, ReviewTakeOverError> {
        const guard = this.guardTakeOver(params);
        if (guard.isFail()) {
            return Result.fail(guard.error);
        }
        const { step, owner: previousOwner } = guard.value;

        step.owner = { ...params.actor };
        step.assignmentSource = "takeOver";
        step.assignment = { source: "takeOver", by: { ...params.actor } };

        this.facts.push({
            type: "stepTakenOver",
            occurredOn: params.now,
            actor: { ...params.actor },
            change: { stepId: step.id, fromState: "inReview", toState: "inReview" },
            previousOwner: { ...previousOwner },
            notifyPreviousOwner: params.notifyPreviousOwner ?? true,
            records: [
                {
                    kind: "outcome",
                    userId: params.actor.id,
                    source: "takeOver",
                    ruleId: null,
                    by: { ...params.actor },
                    reason: null
                }
            ]
        });
        return Result.ok();
    }

    public checkApprove(params: ReviewActorCheckParams): Result<void, ReviewDecisionError> {
        return Review.toCheck(this.getOwnedStep("approve", params));
    }

    public approve(params: ReviewDecisionParams): Result<void, ReviewDecisionError> {
        const current = this.getOwnedStep("approve", params);
        if (current.isFail()) {
            return Result.fail(current.error);
        }
        const step = current.value;
        const comment = params.comment?.trim() || null;

        step.state = "approved";
        step.comment = comment;
        step.issues = (params.issues ?? []).map(issue => ({ ...issue }));
        step.finishedOn = params.now;
        this.facts.push({
            type: "stepApproved",
            occurredOn: params.now,
            actor: { ...params.actor },
            change: { stepId: step.id, fromState: "inReview", toState: "approved" },
            comment
        });

        if (this.data.steps.every(item => item.state === "approved")) {
            this.data.state = "approved";
            this.facts.push({
                type: "approved",
                occurredOn: params.now,
                actor: { ...params.actor }
            });
        }
        return Result.ok();
    }

    public checkReject(params: ReviewActorCheckParams): Result<void, ReviewDecisionError> {
        return Review.toCheck(this.getOwnedStep("reject", params));
    }

    public reject(params: ReviewDecisionParams): Result<void, ReviewRejectError> {
        const current = this.getOwnedStep("reject", params);
        if (current.isFail()) {
            return Result.fail(current.error);
        }
        const comment = params.comment?.trim() ?? "";
        if (comment.length < REJECT_COMMENT_MIN_LENGTH) {
            return Result.fail(
                new ReviewValidationError(
                    `A rejection needs a comment of at least ${REJECT_COMMENT_MIN_LENGTH} characters.`
                )
            );
        }
        const step = current.value;

        step.state = "rejected";
        step.comment = comment;
        step.issues = (params.issues ?? []).map(issue => ({ ...issue }));
        step.finishedOn = params.now;
        this.data.state = "rejected";
        this.facts.push({
            type: "stepRejected",
            occurredOn: params.now,
            actor: { ...params.actor },
            change: { stepId: step.id, fromState: "inReview", toState: "rejected" },
            comment
        });
        return Result.ok();
    }

    public checkCancel(): Result<void, ReviewInvalidStateError> {
        return Review.toCheck(this.guardCancel());
    }

    public cancel(params: ReviewCancelParams): Result<void, ReviewInvalidStateError> {
        const guard = this.guardCancel();
        if (guard.isFail()) {
            return Result.fail(guard.error);
        }
        const step = guard.value;

        this.data.state = "cancelled";
        this.data.cancelledBy = { ...params.actor };
        this.facts.push({
            type: "cancelled",
            occurredOn: params.now,
            actor: { ...params.actor },
            stepId: step?.id ?? null,
            stepState: step?.state ?? null,
            reason: params.reason ?? null
        });
        return Result.ok();
    }

    public checkOverride(): Result<void, ReviewInvalidStateError> {
        return Review.toCheck(this.guardOverride());
    }

    public override(params: ReviewOverrideParams): Result<void, ReviewInvalidStateError> {
        const guard = this.guardOverride();
        if (guard.isFail()) {
            return Result.fail(guard.error);
        }
        const step = guard.value;
        const fromStepState = step.state;

        step.state = "overridden";
        step.finishedOn ??= params.now;
        this.data.state = "overridden";
        this.data.overriddenBy = { ...params.actor };
        this.data.overriddenOn = params.now;
        this.facts.push({
            type: "overridden",
            occurredOn: params.now,
            actor: { ...params.actor },
            stepId: step.id,
            fromStepState
        });
        return Result.ok();
    }

    public checkReassign(params: ReviewStepParams): Result<void, ReviewReassignError> {
        return Review.toCheck(this.guardReassign(params));
    }

    public checkReassignTo(
        params: ReviewReassignToCheckParams
    ): Result<void, ReviewReassignCheckError> {
        return Review.toCheck(this.guardReassignTo(params));
    }

    public reassign(params: ReviewReassignParams): Result<void, ReviewReassignTransitionError> {
        const guard = this.guardReassignTo({ stepId: params.stepId, userId: params.owner.id });
        if (guard.isFail()) {
            return Result.fail(guard.error);
        }
        const step = guard.value;
        if (this.isRequestedBy(params.owner)) {
            return Result.fail(
                new ReviewRequesterCannotReviewError({ reviewId: this.data.id, stepId: step.id })
            );
        }
        const previousOwner = step.owner;
        const fromState = step.state;

        step.owner = { ...params.owner };
        if (fromState === "awaiting") {
            step.state = "inReview";
            step.startedOn = params.now;
        }
        step.assignmentSource = "reassign";
        step.assignment = { source: "reassign", by: { ...params.actor } };

        this.facts.push({
            type: "stepReassigned",
            occurredOn: params.now,
            actor: { ...params.actor },
            change: { stepId: step.id, fromState, toState: "inReview" },
            owner: { ...params.owner },
            previousOwner: previousOwner ? { ...previousOwner } : null,
            records: [
                {
                    kind: "outcome",
                    userId: params.owner.id,
                    source: "reassign",
                    ruleId: null,
                    by: { ...params.actor },
                    reason: null
                }
            ]
        });
        return Result.ok();
    }

    public fail(params: ReviewFailParams): Result<void, ReviewFailError> {
        const guard = this.guardFail(params.stepId);
        if (guard.isFail()) {
            return Result.fail(guard.error);
        }
        const step = guard.value;
        if (step.state === "failed") {
            return Result.ok();
        }
        const fromState = step.state;

        step.state = "failed";
        step.comment = params.reason;
        step.finishedOn = params.now;

        this.facts.push({
            type: "stepFailed",
            occurredOn: params.now,
            actor: { ...(step.owner ?? this.data.createdBy) },
            change: { stepId: step.id, fromState, toState: "failed" },
            reason: params.reason
        });
        return Result.ok();
    }

    public checkRestart(params: ReviewStepParams): Result<void, ReviewRestartError> {
        return Review.toCheck(this.guardRestart(params));
    }

    public restart(params: ReviewRestartParams): Result<void, ReviewRestartError> {
        const guard = this.guardRestart(params);
        if (guard.isFail()) {
            return Result.fail(guard.error);
        }
        const step = guard.value;
        const previousTaskId = step.taskId;

        step.runs.push({
            taskId: step.taskId,
            startedOn: step.startedOn ?? step.reachedOn ?? step.finishedOn ?? params.now,
            finishedOn: step.finishedOn,
            outcome: "failed",
            reason: step.comment
        });
        step.state = "pending";
        step.comment = null;
        step.taskId = null;
        step.issues = [];
        step.reachedOn = null;
        step.startedOn = null;
        step.finishedOn = null;

        this.facts.push({
            type: "stepRestarted",
            occurredOn: params.now,
            actor: { ...params.actor },
            change: { stepId: step.id, fromState: "failed", toState: "pending" },
            previousTaskId
        });
        return Result.ok();
    }

    public setTargetFolder(folder: ReviewTargetFolderParams): boolean {
        const current = this.data.targetContext.folder;
        if (!folder.id) {
            if (!current) {
                return false;
            }
            this.data.targetContext.folder = null;
            return true;
        }
        if (current?.id === folder.id && current.type === folder.type) {
            return false;
        }
        this.data.targetContext.folder = { id: folder.id, type: folder.type };
        return true;
    }

    public prepareForSave(): void {
        const lastFact = this.facts[this.facts.length - 1];
        if (lastFact && Date.parse(lastFact.occurredOn) > Date.parse(this.data.lastChangedOn)) {
            this.data.lastChangedOn = lastFact.occurredOn;
        }

        const current = this.resolveCurrentStep();
        if (!current) {
            this.data.isActive = false;
            this.data.currentStepId = null;
            this.data.currentStepState = null;
            this.data.currentStepType = null;
            this.data.currentOwnerId = null;
            this.data.currentCandidateTeamIds = [];
            return;
        }
        this.data.isActive = true;
        this.data.state = SystemWorkflow.deriveReviewState(current.state);
        this.data.currentStepId = current.id;
        this.data.currentStepState = current.state;
        this.data.currentStepType = current.type;
        this.data.currentOwnerId = current.owner?.type === "user" ? current.owner.id : null;
        this.data.currentCandidateTeamIds = [...current.candidateTeamIds];
    }

    public getSystemWorkflow(): ReviewSystemWorkflow | null {
        return SystemWorkflow.fromReview(this.data);
    }

    public pullFacts(): ReviewFact[] {
        return this.facts.splice(0, this.facts.length);
    }

    private guardStart(params: ReviewActorCheckParams): Result<ReviewStep, ReviewReviewerError> {
        const current = this.getRequestedStepIn("start", "awaiting", params.stepId);
        if (current.isFail()) {
            return Result.fail(current.error);
        }
        const step = current.value;
        const reviewer = this.checkReviewer(step, params);
        if (reviewer.isFail()) {
            return Result.fail(reviewer.error);
        }
        return Result.ok(step);
    }

    private guardTakeOver(
        params: ReviewActorCheckParams
    ): Result<ReviewHeldStep, ReviewTakeOverError> {
        const current = this.getRequestedStepIn("takeOver", "inReview", params.stepId);
        if (current.isFail()) {
            return Result.fail(current.error);
        }
        const step = current.value;
        const owner = step.owner;
        if (!owner || owner.type !== "user") {
            return Result.fail(
                new ReviewStepNotTakeableError({
                    reviewId: this.data.id,
                    stepId: step.id,
                    ownerType: owner?.type ?? null
                })
            );
        }
        const reviewer = this.checkReviewer(step, params);
        if (reviewer.isFail()) {
            return Result.fail(reviewer.error);
        }
        if (owner.id === params.actor.id) {
            return Result.fail(
                new ReviewAlreadyOwnerError({ reviewId: this.data.id, stepId: step.id })
            );
        }
        return Result.ok({ step, owner });
    }

    private guardCancel(): Result<ReviewStep | null, ReviewInvalidStateError> {
        const step = this.findCurrentStep();
        if (this.data.state !== "inProgress") {
            return Result.fail(this.createInvalidStateError("cancel", step));
        }
        return Result.ok(step);
    }

    private guardOverride(): Result<ReviewStep, ReviewInvalidStateError> {
        const step = this.resolveCurrentStep();
        const overridable = this.data.state === "inProgress" || this.data.state === "rejected";
        if (!overridable || !step) {
            return Result.fail(this.createInvalidStateError("override", step));
        }
        return Result.ok(step);
    }

    private guardReassign(params: ReviewStepParams): Result<ReviewStep, ReviewReassignError> {
        const awaiting = this.getRequestedStepIn("reassign", "awaiting", params.stepId);
        if (awaiting.isOk()) {
            return Result.ok(awaiting.value);
        }
        const inReview = this.getRequestedStepIn("reassign", "inReview", params.stepId);
        if (inReview.isFail()) {
            return Result.fail(inReview.error);
        }
        const step = inReview.value;
        if (step.owner?.type !== "user") {
            return Result.fail(
                new ReviewStepNotReassignableError({
                    reviewId: this.data.id,
                    stepId: step.id,
                    ownerType: step.owner?.type ?? null
                })
            );
        }
        return Result.ok(step);
    }

    private guardReassignTo(
        params: ReviewReassignToCheckParams
    ): Result<ReviewStep, ReviewReassignCheckError> {
        const guard = this.guardReassign(params);
        if (guard.isFail()) {
            return Result.fail(guard.error);
        }
        const step = guard.value;
        if (step.owner?.type === "user" && step.owner.id === params.userId) {
            return Result.fail(
                new ReviewAlreadyOwnerError({ reviewId: this.data.id, stepId: step.id })
            );
        }
        return Result.ok(step);
    }

    private guardFail(stepId: string): Result<ReviewStep, ReviewFailError> {
        const step = this.findCurrentStep();
        if (this.data.state === "inProgress" && step && step.id !== stepId) {
            return Result.fail(
                new ReviewStepNotCurrentError({
                    reviewId: this.data.id,
                    stepId,
                    currentStepId: step.id
                })
            );
        }
        const failable =
            step?.state === "pending" || step?.state === "inReview" || step?.state === "failed";
        if (this.data.state !== "inProgress" || !step || !failable) {
            return Result.fail(this.createInvalidStateError("fail", step));
        }
        return Result.ok(step);
    }

    private guardRestart(params: ReviewStepParams): Result<ReviewStep, ReviewRestartError> {
        return this.getRequestedStepIn("restart", "failed", params.stepId);
    }

    private static toCheck<TError>(guard: Result<unknown, TError>): Result<void, TError> {
        if (guard.isFail()) {
            return Result.fail(guard.error);
        }
        return Result.ok();
    }

    private findCurrentStep(): ReviewStep | null {
        return this.data.steps.find(step => step.state !== "approved") ?? null;
    }

    private getCurrentStepIn(
        transition: ReviewTransitionName,
        stepState: StepState
    ): Result<ReviewStep, ReviewInvalidStateError> {
        const step = this.findCurrentStep();
        if (this.data.state !== "inProgress" || !step || step.state !== stepState) {
            return Result.fail(this.createInvalidStateError(transition, step));
        }
        return Result.ok(step);
    }

    private createInvalidStateError(
        transition: ReviewTransitionName,
        step: ReviewStep | null
    ): ReviewInvalidStateError {
        return new ReviewInvalidStateError({
            reviewId: this.data.id,
            transition,
            reviewState: this.data.state,
            stepId: step?.id ?? null,
            stepState: step?.state ?? null
        });
    }

    private getRequestedStepIn(
        transition: ReviewTransitionName,
        stepState: StepState,
        stepId: string
    ): Result<ReviewStep, ReviewInvalidStateError | ReviewStepNotCurrentError> {
        const current = this.findCurrentStep();
        if (this.data.state === "inProgress" && current && current.id !== stepId) {
            return Result.fail(
                new ReviewStepNotCurrentError({
                    reviewId: this.data.id,
                    stepId,
                    currentStepId: current.id
                })
            );
        }
        return this.getCurrentStepIn(transition, stepState);
    }

    private withoutRequesterOwner(resolution: StepAssignmentResolution): StepAssignmentResolution {
        const owner = resolution.owner;
        if (!owner || !this.isRequestedBy(owner)) {
            return resolution;
        }
        return {
            owner: null,
            candidateTeamIds: [...resolution.candidateTeamIds],
            assignment: { source: "pool", reason: REQUESTER_OWNER_REASON },
            records: [
                ...resolution.records.filter(record => record.kind === "skip"),
                {
                    kind: "outcome",
                    userId: null,
                    source: "pool",
                    ruleId: null,
                    by: null,
                    reason: REQUESTER_OWNER_REASON
                }
            ]
        };
    }

    private resolveCurrentStep(): ReviewStep | null {
        if (this.data.state === "cancelled") {
            return null;
        }
        return this.findCurrentStep() ?? this.data.steps.at(-1) ?? null;
    }

    private getOwnedStep(
        transition: ReviewTransitionName,
        params: ReviewActorCheckParams
    ): Result<ReviewStep, ReviewDecisionError> {
        const current = this.getRequestedStepIn(transition, "inReview", params.stepId);
        if (current.isFail()) {
            return Result.fail(current.error);
        }
        const step = current.value;
        const actor = params.actor;
        const owner = step.owner;
        if (!owner || owner.type !== actor.type || owner.id !== actor.id) {
            return Result.fail(
                new ReviewNotOwnerError({ reviewId: this.data.id, stepId: step.id })
            );
        }
        if (actor.type === "user") {
            const isCandidate = params.actorTeamIds.some(teamId =>
                step.candidateTeamIds.includes(teamId)
            );
            if (!isCandidate) {
                return Result.fail(
                    new ReviewNotCandidateError({ reviewId: this.data.id, stepId: step.id })
                );
            }
        }
        return Result.ok(step);
    }

    private checkReviewer(
        step: ReviewStep,
        params: ReviewActorCheckParams
    ): Result<
        void,
        ReviewActorNotUserError | ReviewRequesterCannotReviewError | ReviewNotCandidateError
    > {
        if (params.actor.type !== "user") {
            return Result.fail(
                new ReviewActorNotUserError({
                    reviewId: this.data.id,
                    stepId: step.id,
                    actorType: params.actor.type
                })
            );
        }
        if (this.isRequestedBy(params.actor)) {
            return Result.fail(
                new ReviewRequesterCannotReviewError({ reviewId: this.data.id, stepId: step.id })
            );
        }
        const isCandidate = params.actorTeamIds.some(teamId =>
            step.candidateTeamIds.includes(teamId)
        );
        if (!isCandidate) {
            return Result.fail(
                new ReviewNotCandidateError({ reviewId: this.data.id, stepId: step.id })
            );
        }
        return Result.ok();
    }
}
