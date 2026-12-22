import { ReviewActor } from "@webiny/workflows/api/domain/review/ReviewActor.js";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { ReviewData } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewStep } from "@webiny/workflows/api/domain/review/types.js";
import { ReviewRepository } from "@webiny/workflows/api/domain/review/abstractions/ReviewRepository.js";
import { expectOk } from "./pages.js";
import { TEST_AUTOMATION_ID } from "./TestAutomationDefinition.js";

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

export const seedRejectedStep = async (
    context: CmsContext,
    review: ReviewData
): Promise<ReviewData> => {
    return expectOk(
        await context.container.resolve(ReviewRepository).update({
            ...review,
            currentStepState: "rejected",
            steps: review.steps.map((step): ReviewStep => ({ ...step, state: "rejected" }))
        })
    );
};
