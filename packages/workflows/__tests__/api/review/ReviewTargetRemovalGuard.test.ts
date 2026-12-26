import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { ReviewErrorCode } from "~/shared/review/errors.js";
import { ARTICLE_MODEL } from "~tests/api/__helpers/fixtures.js";
import { createStartedReview } from "~tests/api/__helpers/fixtures.js";
import { createWorkflow } from "~tests/api/__helpers/fixtures.js";
import { toSaveData } from "~tests/api/__helpers/fixtures.js";
import { GetBoundWorkflowUseCase } from "~/api/features/workflow/GetBoundWorkflow/index.js";
import { ListReviewsByTargetsUseCase } from "~/api/features/review/ListReviewsByTargets/index.js";
import { ListTargetReviewsUseCase } from "~/api/features/review/ListTargetReviews/index.js";
import { ReviewTargetRemovalGuard } from "~/api/features/review/ReviewTargetRemovalGuard/index.js";
import { ReviewTargetRemovalGuard as ReviewTargetRemovalGuardImplementation } from "~/api/features/review/ReviewTargetRemovalGuard/ReviewTargetRemovalGuard.js";
import type { ReviewData } from "~/api/domain/review/types.js";

const createReviewOf = (targetId: string): ReviewData => {
    const review = createStartedReview({
        id: `review-of-${targetId}`,
        targetRevisionId: `${targetId}#0001`
    });
    return toSaveData(review);
};

const createGuard = (bound: boolean, reviews: ReviewData[]): ReviewTargetRemovalGuard.Interface => {
    const container = new Container();
    const getBoundWorkflow: GetBoundWorkflowUseCase.Interface = {
        execute: async () => Result.ok(bound ? createWorkflow() : null)
    };
    const listReviews = {
        execute: async () => Result.ok(reviews)
    };
    container.registerInstance(GetBoundWorkflowUseCase, getBoundWorkflow);
    container.registerInstance(ListReviewsByTargetsUseCase, listReviews);
    container.registerInstance(ListTargetReviewsUseCase, listReviews);
    container.register(ReviewTargetRemovalGuardImplementation);
    return container.resolve(ReviewTargetRemovalGuard);
};

describe("ReviewTargetRemovalGuard", () => {
    it("passes on a namespace that is not bound to a workflow", async () => {
        const guard = createGuard(false, [createReviewOf("article-1")]);

        const result = await guard.check({
            model: ARTICLE_MODEL,
            targetIds: ["article-1"],
            action: "delete"
        });

        expect(result.isOk()).toBe(true);
    });

    it("passes when no target has an in-progress review", async () => {
        const guard = createGuard(true, []);

        const result = await guard.check({
            model: ARTICLE_MODEL,
            targetIds: ["article-1"],
            action: "trash"
        });

        expect(result.isOk()).toBe(true);
    });

    it("fails a delete with the blocking reviews in the order of the targets", async () => {
        const guard = createGuard(true, [createReviewOf("article-2"), createReviewOf("article-1")]);

        const result = await guard.check({
            model: ARTICLE_MODEL,
            targetIds: ["article-1", "article-2"],
            action: "delete"
        });

        expect(result.isFail() && result.error.code).toBe(ReviewErrorCode.ActiveReviewOnTrash);
        const reviewIds = result.isFail() && result.error.data.reviews.map(item => item.reviewId);
        expect(reviewIds).toEqual(["review-of-article-1", "review-of-article-2"]);
    });

    it("fails a move with the first review locking the target", async () => {
        const guard = createGuard(true, [createReviewOf("article-1")]);

        const result = await guard.check({
            model: ARTICLE_MODEL,
            targetIds: ["article-1"],
            action: "move"
        });

        expect(result.isFail() && result.error.code).toBe("Workflows/Review/TargetLocked");
    });
});
