import { ReviewActor } from "@webiny/workflows/api/domain/review/ReviewActor.js";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { ReviewData } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewStep } from "@webiny/workflows/api/domain/review/types.js";
import { ReviewRepository } from "@webiny/workflows/api/domain/review/abstractions/ReviewRepository.js";
import { AssignmentRepository } from "@webiny/workflows/api/domain/assignment/abstractions/AssignmentRepository.js";
import { expectOk } from "./entries.js";
import { STEP_ID } from "./engine.js";
import { REQUESTER } from "./identities.js";
import { TEST_AUTOMATION_ID } from "./TestAutomationDefinition.js";

export const SKIP_RECORD_REASON = "The requester cannot review their own content.";

export type FailedStepType = "ai" | "automation";

export const seedFailedStep = async (
    context: CmsContext,
    review: ReviewData,
    type: FailedStepType = "ai"
): Promise<ReviewData> => {
    const failed: ReviewData = {
        ...review,
        currentStepState: "failed",
        currentStepType: type,
        steps: review.steps.map((step): ReviewStep => {
            return { ...step, type, state: "failed" };
        })
    };
    return expectOk(await context.container.resolve(ReviewRepository).update(failed));
};

export const FAILED_REASON = "The automation failed.";

export const seedFailedAutomationStep = async (
    context: CmsContext,
    review: ReviewData,
    reason: string = FAILED_REASON
): Promise<ReviewData> => {
    const owner = ReviewActor.automationFor(review.createdBy);
    const failed: ReviewData = {
        ...review,
        currentStepState: "failed",
        currentStepType: "automation",
        currentOwnerId: owner.id,
        steps: review.steps.map((step): ReviewStep => {
            return {
                ...step,
                type: "automation",
                config: { automationId: TEST_AUTOMATION_ID, settings: { mode: "approve" } },
                state: "failed",
                owner,
                comment: reason,
                taskId: "task-old",
                reachedOn: "2026-10-13T10:00:00.000Z",
                startedOn: "2026-10-13T10:00:00.000Z",
                finishedOn: "2026-10-13T10:01:00.000Z"
            };
        })
    };
    return expectOk(await context.container.resolve(ReviewRepository).update(failed));
};

export const seedAssignmentRecords = async (
    context: CmsContext,
    review: ReviewData
): Promise<void> => {
    const repository = context.container.resolve(AssignmentRepository);
    const written = expectOk(await repository.list({ where: { reviewId: review.id } }));
    const writtenIds = written.items.map(record => record.id);
    expectOk(await repository.deleteMany(writtenIds));
    expectOk(
        await repository.create({
            reviewId: review.id,
            workflowId: review.workflowId,
            stepId: STEP_ID,
            userId: null,
            assignedOn: "2026-10-13T10:00:00.000Z",
            source: "pool",
            ruleId: null,
            by: null,
            reason: null,
            kind: "outcome"
        })
    );
    expectOk(
        await repository.create({
            reviewId: review.id,
            workflowId: review.workflowId,
            stepId: STEP_ID,
            userId: REQUESTER.id,
            assignedOn: "2026-10-13T10:01:00.000Z",
            source: "roundRobin",
            ruleId: null,
            by: null,
            reason: SKIP_RECORD_REASON,
            kind: "skip"
        })
    );
};

export interface SeededReviewTarget {
    id: string;
    model: string;
    targetId: string;
    targetRevisionId: string;
}

export const seedReviewOnTarget = async (
    context: CmsContext,
    review: ReviewData,
    target: SeededReviewTarget
): Promise<ReviewData> => {
    return expectOk(
        await context.container.resolve(ReviewRepository).create({ ...review, ...target })
    );
};
