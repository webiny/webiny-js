import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { ReviewData } from "@webiny/api-workflows/domain/review/types.js";
import { ReviewApprovedEvent } from "@webiny/api-workflows/features/review/ApproveReviewStep/events.js";
import { ReviewStepApprovedEvent } from "@webiny/api-workflows/features/review/ApproveReviewStep/events.js";
import { ReviewStepRejectedEvent } from "@webiny/api-workflows/features/review/RejectReviewStep/events.js";
import { ReviewRequestedEvent } from "@webiny/api-workflows/features/review/RequestReview/events.js";
import { ReviewStepReachedEvent } from "@webiny/api-workflows/features/review/ReviewStepReacher/events.js";
import type { ReviewEvent } from "@webiny/api-workflows/features/review/shared/events.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ListActivityRecordsRepository } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { ReviewFixture } from "../features/captureReviewActivity/ReviewFixture.js";
import { ARTICLE_TEST_MODEL_ID } from "./ArticleTestModel.js";
import { useCaptureRequest } from "./useCaptureRequest.js";

/*
 * Review capture on a real entry and real storage. The workflows engine itself is not run: its
 * test context needs a mailer, websockets, folders and background tasks. Its events are published
 * as the engine's `ReviewSaver` publishes them, through the request's own event publisher, so the
 * path from the event to the stored record is the production one.
 */

const request = useCaptureRequest();

const createEntry = async (container: Container, title: string): Promise<CmsEntry> => {
    const model = await container.resolve(GetModelUseCase).execute(ARTICLE_TEST_MODEL_ID);
    if (model.isFail()) {
        throw new Error(`resolving the test model failed: ${String(model.error)}`);
    }

    const created = await container
        .resolve(CreateEntryUseCase)
        .execute(model.value, { values: { title } });
    if (created.isFail()) {
        throw new Error(`create failed: ${String(created.error)}`);
    }

    return created.value;
};

const activityOf = async (container: Container, entryId: string): Promise<ActivityRecord[]> => {
    const result = await container.resolve(ListActivityRecordsRepository).execute({
        target: { type: "cms-entry", id: entryId },
        limit: 100
    });
    if (result.isFail()) {
        throw new Error(`listing activity failed: ${String(result.error)}`);
    }
    return result.value.records;
};

/** The review of an entry, as the engine saves it. */
const reviewOf = (entry: CmsEntry, overrides: Partial<ReviewData> = {}): ReviewData => {
    return ReviewFixture.review({
        id: `review-${entry.entryId}`,
        model: `cms.${ARTICLE_TEST_MODEL_ID}`,
        targetId: entry.entryId,
        targetRevisionId: entry.id,
        ...overrides
    });
};

/** Publishes one save's facts in order, as `ReviewSaver` does. */
const publishSave = async (container: Container, events: ReviewEvent[]): Promise<void> => {
    const publisher = container.resolve(EventPublisher);
    for (const event of events) {
        // oxlint-disable-next-line no-await-in-loop -- facts are published in order, as the engine does.
        await publisher.publish(event);
    }
};

const base = ReviewFixture.base();

describe("review capture, on a real entry", () => {
    it("records a request and an approval on the entry's timeline, after its creation", async () => {
        const records = await request.withContainer(async container => {
            const entry = await createEntry(container, "Under review");
            const requested = reviewOf(entry, { lastChangedOn: "2026-12-10T10:00:00.000Z" });
            const approved = reviewOf(entry, {
                state: "approved",
                lastChangedOn: "2026-12-10T10:05:00.000Z"
            });

            await publishSave(container, [
                new ReviewRequestedEvent({
                    review: requested,
                    fact: { type: "requested", ...base }
                }),
                new ReviewStepReachedEvent({
                    review: requested,
                    fact: {
                        type: "stepReached",
                        ...base,
                        change: { stepId: "s1", fromState: "pending", toState: "awaiting" }
                    } as never
                })
            ]);
            await publishSave(container, [
                new ReviewStepApprovedEvent({
                    review: approved,
                    fact: {
                        type: "stepApproved",
                        ...base,
                        change: ReviewFixture.change("s1"),
                        comment: "Ship it"
                    }
                }),
                new ReviewApprovedEvent({ review: approved, fact: { type: "approved", ...base } })
            ]);

            return activityOf(container, entry.entryId);
        });

        expect(records.map(record => record.action)).toEqual([
            "review.approved",
            "review.step.approved",
            "review.step.reached",
            "review.requested",
            "entry.create"
        ]);

        const [reviewApproved, stepApproved, reached, requested, created] = records;
        expect(reviewApproved!.correlationId).toBe(stepApproved!.correlationId);
        expect(reached!.correlationId).toBe(requested!.correlationId);
        expect(requested!.correlationId).not.toBe(stepApproved!.correlationId);
        expect(stepApproved!.revision).toBe(created!.revision);
    });

    it("stores the step and whether a comment was left, never the comment", async () => {
        const records = await request.withContainer(async container => {
            const entry = await createEntry(container, "To be rejected");
            const review = reviewOf(entry, { state: "rejected" });

            await publishSave(container, [
                new ReviewStepRejectedEvent({
                    review,
                    fact: {
                        type: "stepRejected",
                        ...base,
                        change: ReviewFixture.change("s2"),
                        comment: "The embargo lifts on Friday"
                    }
                })
            ]);

            return activityOf(container, entry.entryId);
        });

        const stored = JSON.stringify(records.map(record => record.toDto()));
        expect(stored).not.toContain("embargo");

        const rejected = records.find(record => record.action === "review.step.rejected")!;
        expect(rejected.subject).toEqual({ id: "s2", label: "Legal" });
        expect(rejected.hasNote).toBe(true);
        expect(rejected.actor).toEqual({
            id: "reviewer-1",
            type: "admin",
            displayName: "Grace Reviewer"
        });
        expect(records.map(record => record.action)).toContain("review.rejected");
    });
});
