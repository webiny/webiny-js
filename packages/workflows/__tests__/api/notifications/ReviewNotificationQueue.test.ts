import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { RecordingReviewNotificationTaskTrigger } from "~tests/api/__helpers/RecordingReviewNotificationTaskTrigger.js";
import { createNotificationReview } from "~tests/api/__helpers/notificationReviews.js";
import { createUnhandledFact } from "~tests/api/__helpers/fixtures.js";
import type { ReviewNotificationItem } from "~/api/features/notifications/ReviewNotificationsTask/index.js";
import { ReviewNotificationQueue } from "~/api/features/notifications/ReviewNotificationQueue/index.js";
import { ReviewNotificationTaskTrigger } from "~/api/features/notifications/ReviewNotificationTaskTrigger/index.js";

const createItem = (id: string): ReviewNotificationItem => {
    return { review: { ...createNotificationReview(), id }, facts: [createUnhandledFact()] };
};

const setup = async () => {
    const trigger = new RecordingReviewNotificationTaskTrigger();
    const { context } = await createContextHandler({
        setup: container => {
            container.registerInstance(ReviewNotificationTaskTrigger, trigger);
        }
    });
    const queue = context.container.resolve(ReviewNotificationQueue);
    return { queue, trigger };
};

describe("ReviewNotificationQueue", () => {
    it("triggers a task per item outside a batch", async () => {
        const { queue, trigger } = await setup();

        await queue.enqueue(createItem("review-1"));
        await queue.enqueue(createItem("review-2"));

        expect(trigger.calls.map(call => call.items.map(item => item.review.id))).toEqual([
            ["review-1"],
            ["review-2"]
        ]);
    });

    it("triggers one task for everything enqueued in a batch, after the work", async () => {
        const { queue, trigger } = await setup();

        const result = await queue.batch(async () => {
            await queue.enqueue(createItem("review-1"));
            await queue.enqueue(createItem("review-2"));
            expect(trigger.calls).toEqual([]);
            return "done";
        });

        expect(result).toBe("done");
        expect(trigger.calls).toHaveLength(1);
        expect(trigger.calls[0].items.map(item => item.review.id)).toEqual([
            "review-1",
            "review-2"
        ]);
    });

    it("lets nested batches share the outermost one", async () => {
        const { queue, trigger } = await setup();

        await queue.batch(async () => {
            await queue.enqueue(createItem("review-1"));
            await queue.batch(async () => {
                await queue.enqueue(createItem("review-2"));
            });
            expect(trigger.calls).toEqual([]);
        });

        expect(trigger.calls).toHaveLength(1);
        expect(trigger.calls[0].items).toHaveLength(2);
    });

    it("still triggers what was enqueued when the work throws, and rethrows", async () => {
        const { queue, trigger } = await setup();

        await expect(
            queue.batch(async () => {
                await queue.enqueue(createItem("review-1"));
                throw new Error("The work failed.");
            })
        ).rejects.toThrow("The work failed.");

        expect(trigger.calls).toHaveLength(1);
        expect(trigger.calls[0].items.map(item => item.review.id)).toEqual(["review-1"]);
    });

    it("starts the next batch afresh", async () => {
        const { queue, trigger } = await setup();

        await queue.batch(() => queue.enqueue(createItem("review-1")));
        await queue.batch(() => queue.enqueue(createItem("review-2")));

        expect(trigger.calls.map(call => call.items.map(item => item.review.id))).toEqual([
            ["review-1"],
            ["review-2"]
        ]);
    });
});
