import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { captureLoggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { loggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { fakeTaskFaults } from "~tests/api/__helpers/FakeTaskService.js";
import { resetFakeTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { triggeredTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { createNotificationReview } from "~tests/api/__helpers/notificationReviews.js";
import { createUnhandledFact } from "~tests/api/__helpers/fixtures.js";
import { NOW } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationTaskTrigger } from "~/api/features/notifications/ReviewNotificationTaskTrigger/index.js";
import { REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID } from "~/api/features/notifications/shared/constants.js";

const createApprovedFact = (): ReviewFact => {
    return { type: "approved", occurredOn: NOW, actor: requester };
};

const setup = async () => {
    const { context } = await createContextHandler({
        notificationTasks: "queued",
        setup: container => {
            captureLoggedErrors(container);
        }
    });
    const trigger = context.container.resolve(ReviewNotificationTaskTrigger);
    return { context, trigger };
};

describe("ReviewNotificationTaskTrigger", () => {
    beforeEach(() => {
        resetFakeTasks();
        loggedErrors.length = 0;
        fakeTaskFaults.trigger = "none";
    });

    it("starts one task with every item that has a notifying fact, as the current identity", async () => {
        const { context, trigger } = await setup();
        const items = [
            { review: createNotificationReview(), facts: [createApprovedFact()] },
            {
                review: { ...createNotificationReview(), id: "review-2" },
                facts: [createApprovedFact()]
            }
        ];

        await trigger.trigger({ items });

        const identity = context.container.resolve(IdentityContext).getIdentity();
        expect(triggeredTasks).toEqual([
            {
                id: "task-1",
                definition: REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID,
                name: "Workflow review notifications",
                input: { items },
                identityId: identity.id,
                identityType: identity.type
            }
        ]);
    });

    it("leaves out the items without a notifying fact", async () => {
        const { trigger } = await setup();
        const kept = { review: createNotificationReview(), facts: [createApprovedFact()] };
        const left = {
            review: { ...createNotificationReview(), id: "review-2" },
            facts: [createUnhandledFact()]
        };

        await trigger.trigger({ items: [left, kept] });

        expect(triggeredTasks).toHaveLength(1);
        expect(triggeredTasks[0].input).toEqual({ items: [kept] });
    });

    it("starts no task without items, without facts or with facts no handler handles", async () => {
        const { trigger } = await setup();

        await trigger.trigger({ items: [] });
        await trigger.trigger({ items: [{ review: createNotificationReview(), facts: [] }] });
        await trigger.trigger({
            items: [{ review: createNotificationReview(), facts: [createUnhandledFact()] }]
        });

        expect(triggeredTasks).toEqual([]);
    });

    it.each(["fail", "throw"] as const)(
        "logs a %s of the task start and does not reject",
        async fault => {
            const { trigger } = await setup();
            fakeTaskFaults.trigger = fault;

            await expect(
                trigger.trigger({
                    items: [{ review: createNotificationReview(), facts: [createApprovedFact()] }]
                })
            ).resolves.toBeUndefined();

            expect(loggedErrors).toHaveLength(1);
            expect(loggedErrors[0].message).toBe("Could not start the review notifications task.");
            expect(loggedErrors[0].fields.reviewIds).toEqual([createNotificationReview().id]);
        }
    );
});
