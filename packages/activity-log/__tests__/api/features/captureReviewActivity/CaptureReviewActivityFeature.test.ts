import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { EventPublisherFeature } from "@webiny/api-core/features/eventPublisher/feature.js";
import { ReviewApprovedEvent } from "@webiny/api-workflows/features/review/ApproveReviewStep/events.js";
import { ReviewStepApprovedEvent } from "@webiny/api-workflows/features/review/ApproveReviewStep/events.js";
import { ReviewCancelledEvent } from "@webiny/api-workflows/features/review/CancelReview/events.js";
import { ReviewOverriddenEvent } from "@webiny/api-workflows/features/review/OverrideReview/events.js";
import { ReviewStepReassignedEvent } from "@webiny/api-workflows/features/review/ReassignReviewStep/events.js";
import { ReviewStepRejectedEvent } from "@webiny/api-workflows/features/review/RejectReviewStep/events.js";
import { ReviewRequestedEvent } from "@webiny/api-workflows/features/review/RequestReview/events.js";
import { ReviewStepRestartedEvent } from "@webiny/api-workflows/features/review/RestartReviewStep/events.js";
import { ReviewStepReachedEvent } from "@webiny/api-workflows/features/review/ReviewStepReacher/events.js";
import { ReviewStepFailedEvent } from "@webiny/api-workflows/features/review/shared/events.js";
import { ReviewStepStartedEvent } from "@webiny/api-workflows/features/review/StartReviewStep/events.js";
import { ReviewStepTakenOverEvent } from "@webiny/api-workflows/features/review/TakeOverReviewStep/events.js";
import type { ReviewEvent } from "@webiny/api-workflows/features/review/shared/events.js";
import { CaptureReviewActivityFeature } from "~/api/features/captureReviewActivity/feature.js";
import { ActivityWriter } from "~/api/features/writeActivity/index.js";
import { RecordingLogger } from "../../support/RecordingLogger.js";
import { ReviewFixture } from "./ReviewFixture.js";

/*
 * Review capture, driven by the workflows app's own event classes through the real event
 * publisher: the event resolves its handler abstraction, so a handler registered on the wrong one
 * fails here. Only the writer is faked; everything it is handed is asserted.
 */

const harness = (write: (params: ActivityWriter.Params) => unknown = async () => null) => {
    const container = new Container();
    const writeSpy = vi.fn(write);
    const logger = new RecordingLogger();

    container.registerInstance(ActivityWriter, { write: writeSpy } as never);
    container.registerInstance(Logger, logger);
    EventPublisherFeature.register(container);
    CaptureReviewActivityFeature.register(container);

    const publisher = container.resolve(EventPublisher);

    return {
        publish: (event: ReviewEvent) => publisher.publish(event),
        written: () => writeSpy.mock.calls.map(call => call[0] as ActivityWriter.Params),
        logger
    };
};

const review = ReviewFixture.review();
const base = ReviewFixture.base();
const change = ReviewFixture.change("s2");

/** Every review event, with the action it records and the step it names. */
const EVERY_EVENT: [string, ReviewEvent, string, string | undefined][] = [
    [
        "requested",
        new ReviewRequestedEvent({ review, fact: { type: "requested", ...base } }),
        "review.requested",
        undefined
    ],
    [
        "step reached",
        new ReviewStepReachedEvent({
            review,
            fact: { type: "stepReached", ...base, change } as never
        }),
        "review.step.reached",
        "s2"
    ],
    [
        "step started",
        new ReviewStepStartedEvent({
            review,
            fact: { type: "stepStarted", ...base, change } as never
        }),
        "review.step.started",
        "s2"
    ],
    [
        "step taken over",
        new ReviewStepTakenOverEvent({
            review,
            fact: { type: "stepTakenOver", ...base, change } as never
        }),
        "review.step.takenOver",
        "s2"
    ],
    [
        "step reassigned",
        new ReviewStepReassignedEvent({
            review,
            fact: { type: "stepReassigned", ...base, change } as never
        }),
        "review.step.reassigned",
        "s2"
    ],
    [
        "step approved",
        new ReviewStepApprovedEvent({
            review,
            fact: { type: "stepApproved", ...base, change, comment: null }
        }),
        "review.step.approved",
        "s2"
    ],
    [
        "step rejected",
        new ReviewStepRejectedEvent({
            review,
            fact: { type: "stepRejected", ...base, change, comment: null }
        }),
        "review.step.rejected",
        "s2"
    ],
    [
        "step failed",
        new ReviewStepFailedEvent({
            review,
            fact: { type: "stepFailed", ...base, change, reason: "The task timed out." }
        }),
        "review.step.failed",
        "s2"
    ],
    [
        "step restarted",
        new ReviewStepRestartedEvent({
            review,
            fact: { type: "stepRestarted", ...base, change, previousTaskId: null }
        }),
        "review.step.restarted",
        "s2"
    ],
    [
        "cancelled",
        new ReviewCancelledEvent({
            review,
            fact: { type: "cancelled", ...base, stepId: "s2", stepState: "inReview", reason: null }
        }),
        "review.cancelled",
        undefined
    ],
    [
        "approved",
        new ReviewApprovedEvent({ review, fact: { type: "approved", ...base } }),
        "review.approved",
        undefined
    ],
    [
        "overridden",
        new ReviewOverriddenEvent({
            review,
            fact: { type: "overridden", ...base, stepId: "s2", fromStepState: "inReview" }
        }),
        "review.overridden",
        undefined
    ]
];

describe("every review event", () => {
    it.each(EVERY_EVENT)("records %s once, with its action", async (_name, event, action) => {
        const { publish, written } = harness();

        await publish(event);

        expect(written().map(params => params.action)).toEqual([action]);
    });

    it.each(EVERY_EVENT)("names the step for %s only when it is about one", async (...row) => {
        const [, event, , stepId] = row;
        const { publish, written } = harness();

        await publish(event);

        expect(written()[0]!.subject?.id).toBe(stepId);
    });

    it.each(EVERY_EVENT)("records %s against the revision under review", async (_name, event) => {
        const { publish, written } = harness();

        await publish(event);

        expect(written()[0]!.target.id).toBe("abc");
        expect(written()[0]!.target.revision).toBe("abc#0003");
    });

    it("covers all twelve events the workflows app publishes", () => {
        // The coverage test checks the list against the workflows source; this one keeps the
        // table above honest about it.
        expect(new Set(EVERY_EVENT.map(([, event]) => event.eventType)).size).toBe(12);
    });
});

describe("the step", () => {
    it("is named by its title as the review holds it", async () => {
        const { publish, written } = harness();

        await publish(
            new ReviewStepStartedEvent({
                review,
                fact: { type: "stepStarted", ...base, change } as never
            })
        );

        expect(written()[0]!.subject).toEqual({ id: "s2", label: "Legal" });
    });

    it("is named by its id when the review no longer holds it", async () => {
        const { publish, written } = harness();

        await publish(
            new ReviewStepStartedEvent({
                review: ReviewFixture.review({ steps: [] }),
                fact: { type: "stepStarted", ...base, change } as never
            })
        );

        expect(written()[0]!.subject).toEqual({ id: "s2", label: "s2" });
    });
});

describe("the comment", () => {
    const approvedWith = (comment: string | null) => {
        return new ReviewStepApprovedEvent({
            review,
            fact: { type: "stepApproved", ...base, change, comment }
        });
    };

    it("is recorded as present, and never stored", async () => {
        const { publish, written } = harness();

        await publish(approvedWith("Paragraph three misquotes the minister"));

        expect(written()[0]!.hasNote).toBe(true);
        expect(JSON.stringify(written())).not.toContain("minister");
    });

    it("is recorded as absent when there is none", async () => {
        const { publish, written } = harness();

        await publish(approvedWith(null));

        expect(written()[0]!.hasNote).toBe(false);
    });

    it("is recorded as absent when it is only whitespace", async () => {
        const { publish, written } = harness();

        await publish(approvedWith("   "));

        expect(written()[0]!.hasNote).toBe(false);
    });

    it("is recorded as present on a rejection too, and never stored", async () => {
        const { publish, written } = harness();

        await publish(
            new ReviewStepRejectedEvent({
                review,
                fact: { type: "stepRejected", ...base, change, comment: "Wrong figures" }
            })
        );

        expect(written()[0]!.hasNote).toBe(true);
        expect(JSON.stringify(written())).not.toContain("Wrong figures");
    });

    it("says nothing about a comment for an action that takes none", async () => {
        const { publish, written } = harness();

        await publish(new ReviewApprovedEvent({ review, fact: { type: "approved", ...base } }));

        expect(written()[0]!.hasNote).toBeUndefined();
    });

    it("keeps a failed step's reason out of the record", async () => {
        const { publish, written } = harness();

        await publish(
            new ReviewStepFailedEvent({
                review,
                fact: { type: "stepFailed", ...base, change, reason: "Webhook returned 500" }
            })
        );

        expect(JSON.stringify(written())).not.toContain("Webhook");
    });
});

describe("the actor", () => {
    it("is the user the fact names, with their identity type", async () => {
        const { publish, written } = harness();

        await publish(new ReviewApprovedEvent({ review, fact: { type: "approved", ...base } }));

        expect(written()[0]!.actor).toEqual({
            id: "reviewer-1",
            type: "admin",
            displayName: "Grace Reviewer"
        });
    });

    it("is an AI step as an AI, not as the identity the task runs as", async () => {
        const { publish, written } = harness();

        await publish(
            new ReviewStepApprovedEvent({
                review,
                fact: {
                    type: "stepApproved",
                    ...ReviewFixture.base(ReviewFixture.AI),
                    change,
                    comment: null
                }
            })
        );

        expect(written()[0]!.actor).toEqual({
            id: "requester-1",
            type: "ai",
            displayName: "Linus Requester"
        });
    });
});

describe("one review save", () => {
    it("correlates a final approval's two records", async () => {
        // The workflows app publishes the step approval and the review approval as two events of
        // one save, each carrying the same saved review.
        const { publish, written } = harness();

        await publish(
            new ReviewStepApprovedEvent({
                review,
                fact: { type: "stepApproved", ...base, change, comment: null }
            })
        );
        await publish(new ReviewApprovedEvent({ review, fact: { type: "approved", ...base } }));

        const [step, whole] = written();
        expect(step!.correlationId).toBeTruthy();
        expect(step!.correlationId).toBe(whole!.correlationId);
    });

    it("does not correlate records of different saves", async () => {
        const { publish, written } = harness();
        const later = ReviewFixture.review({ lastChangedOn: "2026-12-10T10:05:00.000Z" });

        await publish(new ReviewRequestedEvent({ review, fact: { type: "requested", ...base } }));
        await publish(
            new ReviewApprovedEvent({ review: later, fact: { type: "approved", ...base } })
        );

        const [first, second] = written();
        expect(first!.correlationId).not.toBe(second!.correlationId);
    });

    it("records a rejection that ends the review as the step and the review, correlated", async () => {
        const { publish, written } = harness();

        await publish(
            new ReviewStepRejectedEvent({
                review: ReviewFixture.review({ state: "rejected" }),
                fact: { type: "stepRejected", ...base, change, comment: "No" }
            })
        );

        expect(written().map(params => params.action)).toEqual([
            "review.step.rejected",
            "review.rejected"
        ]);
        expect(written()[1]!.subject).toBeUndefined();
        expect(written()[1]!.hasNote).toBeUndefined();
        expect(written()[0]!.correlationId).toBe(written()[1]!.correlationId);
    });

    it("reads the review's state rather than assuming a rejection ends it", async () => {
        const { publish, written } = harness();

        await publish(
            new ReviewStepRejectedEvent({
                review: ReviewFixture.review({ state: "inProgress" }),
                fact: { type: "stepRejected", ...base, change, comment: null }
            })
        );

        expect(written().map(params => params.action)).toEqual(["review.step.rejected"]);
    });
});

describe("reviews of other apps", () => {
    const pageReview = ReviewFixture.review({ model: "wb.page" });

    it("skips a Website Builder review", async () => {
        const { publish, written } = harness();

        await publish(
            new ReviewApprovedEvent({ review: pageReview, fact: { type: "approved", ...base } })
        );

        expect(written()).toEqual([]);
    });

    it("says so in the log rather than dropping it silently", async () => {
        const { publish, logger } = harness();

        await publish(
            new ReviewApprovedEvent({ review: pageReview, fact: { type: "approved", ...base } })
        );

        const infos = logger.calls.filter(call => call.level === "info");
        expect(infos).toHaveLength(1);
        expect(String(infos[0]!.message)).toContain("out of scope");
    });
});

describe("containment", () => {
    it("resolves when the writer throws, and logs it", async () => {
        const { publish, logger } = harness(() => {
            throw new Error("boom");
        });

        await expect(
            publish(new ReviewApprovedEvent({ review, fact: { type: "approved", ...base } }))
        ).resolves.toBeUndefined();
        expect(logger.errors()).toHaveLength(1);
    });

    it("resolves when the review is malformed", async () => {
        const { publish, logger } = harness();

        await expect(
            publish(
                new ReviewApprovedEvent({
                    review: undefined as never,
                    fact: { type: "approved", ...base }
                })
            )
        ).resolves.toBeUndefined();
        expect(logger.errors()).toHaveLength(1);
    });

    it("still records the review after the step's record failed", async () => {
        // A rejection writes two records; a failure writing the first must not cost the second.
        let calls = 0;
        const { publish, written } = harness(() => {
            calls += 1;
            if (calls === 1) {
                throw new Error("first write failed");
            }
            return null;
        });

        await publish(
            new ReviewStepRejectedEvent({
                review: ReviewFixture.review({ state: "rejected" }),
                fact: { type: "stepRejected", ...base, change, comment: null }
            })
        );

        expect(written().map(params => params.action)).toEqual([
            "review.step.rejected",
            "review.rejected"
        ]);
    });
});
