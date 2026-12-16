import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createRoutingContext } from "~tests/api/__helpers/routingContext.js";
import { resetRoutingFakes } from "~tests/api/__helpers/routingContext.js";
import { FakeReviewTargetLoader } from "~tests/api/__helpers/FakeReviewTargetLoader.js";
import { currentIdentityRead } from "~tests/api/__helpers/FakeReviewTargetReadAccess.js";
import { createRequestInput } from "~tests/api/__helpers/reviewContext.js";
import { createWorkflowValues } from "~tests/api/__helpers/fixtures.js";
import { editor } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { StoreWorkflowUseCase } from "~/api/features/workflow/StoreWorkflow/index.js";
import { RequestReviewUseCase } from "~/api/features/review/RequestReview/index.js";
import { ReviewActionGuard } from "~/api/features/review/ReviewActionGuard/index.js";

const setup = async () => {
    const routing = await createRoutingContext({
        setup: container => {
            container.register(FakeReviewTargetLoader);
        }
    });
    const { container } = routing.context;
    expectOk(
        await container
            .resolve(StoreWorkflowUseCase)
            .execute({ workflow: createWorkflowValues(), actor: editor })
    );
    const review = expectOk(
        await container.resolve(RequestReviewUseCase).execute(createRequestInput())
    );
    return { review, guard: container.resolve(ReviewActionGuard) };
};

describe("ReviewActionGuard", () => {
    beforeEach(() => {
        resetRoutingFakes();
    });

    it("reports a review no adapter handles as not found", async () => {
        const { review, guard } = await setup();
        currentIdentityRead.outcome = "unhandled";

        const result = await guard.authorize({ reviewId: review.id, action: "view this review" });

        expect(result.isFail() && result.error.code).toBe("Workflows/Review/NotFound");
    });

    it("rejects a viewer who cannot read the target", async () => {
        const { review, guard } = await setup();
        currentIdentityRead.outcome = "deny";

        const result = await guard.authorize({ reviewId: review.id, action: "view this review" });

        expect(result.isFail() && result.error.code).toBe("Workflows/Workflow/NotAuthorized");
    });

    it("maps a failed read check to a persistence error", async () => {
        const { review, guard } = await setup();
        currentIdentityRead.outcome = "throw";

        const result = await guard.authorize({ reviewId: review.id, action: "view this review" });

        expect(result.isFail() && result.error.code).toBe("Workflows/Review/PersistenceError");
    });
});
