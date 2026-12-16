import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { Review } from "~/api/domain/review/Review.js";
import { createAutomationStep } from "./TestAutomationDefinition.js";
import type { Workflow } from "~/api/domain/workflow/types.js";
import { ARTICLE_MODEL } from "./fixtures.js";
import { createReviewStep } from "./fixtures.js";
import { createWorkflow } from "./fixtures.js";
import { expectOk } from "./fixtures.js";
import { NOW } from "./fixtures.js";
import { requester } from "./fixtures.js";
import { targetContext } from "./fixtures.js";

export const AUTOMATION_STEP_ID = "automation";

export const automationActor = ReviewActor.automationFor(requester);

export const createAutomationWorkflow = (): Workflow => {
    return createWorkflow({
        steps: [
            createAutomationStep({ id: AUTOMATION_STEP_ID, title: "Check links" }),
            createReviewStep({ id: "editorial", title: "Editorial review" })
        ]
    });
};

export const createPendingAutomationReview = (): Review => {
    return expectOk(
        Review.request({
            id: "review-1",
            workflow: createAutomationWorkflow(),
            model: ARTICLE_MODEL,
            targetId: "article-1",
            targetRevisionId: "article-1#0001",
            title: "Article 1",
            targetContext,
            picks: [],
            requester,
            now: NOW
        })
    );
};

export const createRunningAutomationReview = (taskId: string | null = "task-1"): Review => {
    const review = createPendingAutomationReview();
    expectOk(review.reachRun({ actor: requester, owner: automationActor, taskId, now: NOW }));
    review.pullFacts();
    return review;
};

export const createFailedAutomationReview = (
    reason = "The automation failed: boom.",
    now = "2026-10-09T11:00:00.000Z"
): Review => {
    const review = createRunningAutomationReview();
    expectOk(review.fail({ stepId: AUTOMATION_STEP_ID, reason, now }));
    review.pullFacts();
    return review;
};
