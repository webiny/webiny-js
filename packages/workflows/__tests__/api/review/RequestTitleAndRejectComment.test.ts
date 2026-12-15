import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createRequestInput } from "~tests/api/__helpers/reviewContext.js";
import { createReviewContext } from "~tests/api/__helpers/reviewContext.js";
import { recordedSyncs } from "~tests/api/__helpers/RecordingReviewTargetSync.js";
import { recordedEvents } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { workflowEventTypes } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";
import { RequestReviewUseCase } from "~/api/features/review/RequestReview/index.js";
import { StartReviewStepUseCase } from "~/api/features/review/StartReviewStep/index.js";
import { RejectReviewStepUseCase } from "~/api/features/review/RejectReviewStep/index.js";
import { GetReviewUseCase } from "~/api/features/review/GetReview/index.js";

describe("RequestReviewUseCase title", () => {
    it("titles the review with the target's title", async () => {
        const { context } = await createReviewContext();

        const review = expectOk(
            await context.container.resolve(RequestReviewUseCase).execute(createRequestInput())
        );

        expect(review.title).toBe("Article article-1");
    });
});

describe("RejectReviewStepUseCase comment", () => {
    const setup = async () => {
        const { context } = await createReviewContext();
        const requested = expectOk(
            await context.container.resolve(RequestReviewUseCase).execute(createRequestInput())
        );
        const actorInput = {
            reviewId: requested.id,
            stepId: "legal",
            actor: reviewer,
            actorTeamIds: [REVIEW_TEAM_ID]
        };
        expectOk(await context.container.resolve(StartReviewStepUseCase).execute(actorInput));
        recordedSyncs.length = 0;
        recordedEvents.length = 0;
        return {
            context,
            reviewId: requested.id,
            actorInput,
            reject: context.container.resolve(RejectReviewStepUseCase)
        };
    };

    it("refuses a short comment and saves nothing", async () => {
        const { context, reviewId, actorInput, reject } = await setup();

        const result = await reject.execute({ ...actorInput, comment: "Too short" });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/ValidationError");
        expect(result.error.message).toBe("A rejection needs a comment of at least 10 characters.");
        const read = expectOk(
            await context.container.resolve(GetReviewUseCase).execute({ id: reviewId })
        );
        expect(read).toMatchObject({ state: "inProgress", currentStepState: "inReview" });
        expect(recordedSyncs).toEqual([]);
        expect(workflowEventTypes()).toEqual([]);
    });

    it("checks the step state before the comment", async () => {
        const { context } = await createReviewContext();
        const requested = expectOk(
            await context.container.resolve(RequestReviewUseCase).execute(createRequestInput())
        );

        const result = await context.container.resolve(RejectReviewStepUseCase).execute({
            reviewId: requested.id,
            stepId: "legal",
            actor: reviewer,
            actorTeamIds: [REVIEW_TEAM_ID],
            comment: "No."
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/InvalidState");
    });

    it("rejects with a comment of at least 10 characters", async () => {
        const { actorInput, reject } = await setup();

        const result = await reject.execute({ ...actorInput, comment: " Not ready. " });

        const review = expectOk(result);
        expect(review.state).toBe("rejected");
        expect(review.steps[0].comment).toBe("Not ready.");
        expect(workflowEventTypes()).toEqual(["Workflows/Review/StepRejected"]);
    });
});
