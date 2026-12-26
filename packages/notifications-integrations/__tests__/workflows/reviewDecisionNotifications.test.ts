import { describe, expect, it } from "vitest";
import { Container } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ReviewRecipientReadFilter } from "@webiny/workflows/api/features/notifications/ReviewRecipientReadFilter/index.js";
import { CreateNotificationUseCase } from "@webiny/notifications/api/features/CreateNotification/index.js";
import { WorkflowModelParserService } from "@webiny/workflows/api/features/model/WorkflowModelParserService/index.js";
import { ReviewNotificationHandler } from "@webiny/workflows/api/features/notifications/ReviewNotificationHandler/index.js";
import {
    ReviewApprovedEventHandler,
    ReviewStepApprovedEventHandler
} from "@webiny/workflows/api/features/review/ApproveReviewStep/index.js";
import { ReviewStepRejectedEventHandler } from "@webiny/workflows/api/features/review/RejectReviewStep/index.js";
import type { ReviewFact } from "@webiny/workflows/api/domain/review/facts.js";
import type { Actor, ReviewData } from "@webiny/workflows/api/domain/review/types.js";
import { SECRET } from "../__helpers/secret.js";
import { RecordingLogger } from "../__helpers/RecordingLogger.js";
import { FakeReadFilter } from "../__helpers/FakeReadFilter.js";
import { WorkflowApprovedNotificationHandler } from "~/api/workflows/WorkflowApprovedNotificationHandler.js";
import { WorkflowRejectedNotificationHandler } from "~/api/workflows/WorkflowRejectedNotificationHandler.js";

const REQUESTER: Actor = {
    type: "user",
    id: "user-requester",
    displayName: "Rita Requester",
    identityType: "admin"
};
const REVIEWER: Actor = {
    type: "user",
    id: "user-reviewer",
    displayName: "Rob Reviewer",
    identityType: "admin"
};
// An AI or automation actor carries the requester's id and name (D58).
const AI: Actor = { type: "ai", id: REQUESTER.id, displayName: REQUESTER.displayName };
const AUTOMATION: Actor = {
    type: "automation",
    id: REQUESTER.id,
    displayName: REQUESTER.displayName
};

const review = {
    id: "review-1",
    model: "cms.article",
    targetId: "entry-1",
    title: "Spring launch",
    createdBy: REQUESTER,
    steps: [
        { id: "editorial", title: "Editorial check" },
        { id: "legal", title: "Legal sign-off" }
    ]
} as unknown as ReviewData;

const APPROVED_TEXT = "Could not store a workflow approval notification in the inbox.";
const REJECTED_TEXT = "Could not store a workflow rejection notification in the inbox.";

const setup = () => {
    const created: CreateNotificationUseCase.Input[] = [];
    const createMode = { throws: false };
    const readFilter = new FakeReadFilter([REQUESTER.id]);
    const logger = new RecordingLogger();
    const container = new Container();
    container.registerInstance(CreateNotificationUseCase, {
        execute: async (input: CreateNotificationUseCase.Input) => {
            if (createMode.throws) {
                throw new Error(`The storage crashed ${SECRET}.`);
            }
            created.push(input);
            return Result.ok({});
        }
    } as unknown as CreateNotificationUseCase.Interface);
    container.registerInstance(WorkflowModelParserService, {
        parse: () => ({ app: "cms", modelId: "article" })
    } as unknown as WorkflowModelParserService.Interface);
    container.registerInstance(ReviewRecipientReadFilter, readFilter);
    container.registerInstance(Logger, logger as unknown as Logger.Interface);
    container.register(WorkflowApprovedNotificationHandler);
    container.register(WorkflowRejectedNotificationHandler);
    const handlers = container.resolveAll(ReviewNotificationHandler);
    const handle = (fact: ReviewFact) => {
        const handler = handlers.find(candidate => candidate.canHandle(fact));
        if (!handler) {
            throw new Error(`No handler for ${fact.type}.`);
        }
        return handler.handle({ review, fact });
    };
    const approve = (actor: Actor) => {
        const fact: ReviewFact = {
            type: "approved",
            occurredOn: "2026-10-25T10:00:00.000Z",
            actor
        };
        return handle(fact);
    };
    const reject = (actor: Actor, comment: string | null = "Needs work.") => {
        const fact: ReviewFact = {
            type: "stepRejected",
            occurredOn: "2026-10-25T10:00:00.000Z",
            actor,
            change: {
                stepId: "legal",
                fromState: "inReview",
                toState: "rejected"
            },
            comment
        };
        return handle(fact);
    };
    return { container, handlers, created, createMode, readFilter, logger, approve, reject };
};

describe("review decision inbox notifications", () => {
    it("registers its handlers as review notification handlers, no event handlers", () => {
        const { container, handlers } = setup();

        expect(handlers).toHaveLength(2);
        expect(container.resolveAll(ReviewApprovedEventHandler)).toEqual([]);
        expect(container.resolveAll(ReviewStepApprovedEventHandler)).toEqual([]);
        expect(container.resolveAll(ReviewStepRejectedEventHandler)).toEqual([]);
    });

    it("handles only the approved and the rejected fact", () => {
        const { handlers } = setup();
        const other: ReviewFact = {
            type: "overridden",
            occurredOn: "2026-10-25T10:00:00.000Z",
            actor: REVIEWER,
            stepId: "legal",
            fromStepState: "inReview"
        };

        expect(handlers.map(handler => handler.canHandle(other))).toEqual([false, false]);
    });

    it("tells the requester that a reviewer approved or rejected, naming the reviewer", async () => {
        const { created, approve, reject } = setup();

        await approve(REVIEWER);
        await reject(REVIEWER);

        expect(created).toEqual([
            expect.objectContaining({
                recipientId: REQUESTER.id,
                type: "approved",
                actor: { id: REVIEWER.id, displayName: "Rob Reviewer", type: "admin" },
                title: "Spring launch",
                snippet: "All steps approved. It’s ready to publish.",
                link: { app: "cms", contentId: "article:entry-1" }
            }),
            expect.objectContaining({
                recipientId: REQUESTER.id,
                type: "rejected",
                actor: { id: REVIEWER.id, displayName: "Rob Reviewer", type: "admin" },
                title: "Spring launch",
                snippet: "Rob Reviewer: “Needs work.”. Create a new revision to fix it.",
                link: { app: "cms", contentId: "article:entry-1" }
            })
        ]);
    });

    it("tells the requester when an AI or automation step decides, naming the step (R149, D107)", async () => {
        const { created, approve, reject } = setup();

        await approve(AI);
        await reject(AUTOMATION);
        await reject(AI, null);

        expect(
            created.map(item => ({
                type: item.type,
                recipientId: item.recipientId,
                actor: item.actor,
                snippet: item.snippet
            }))
        ).toEqual([
            {
                type: "approved",
                recipientId: REQUESTER.id,
                actor: { id: REQUESTER.id, displayName: "Legal sign-off", type: "ai" },
                snippet: "All steps approved. It’s ready to publish."
            },
            {
                type: "rejected",
                recipientId: REQUESTER.id,
                actor: { id: REQUESTER.id, displayName: "Legal sign-off", type: "automation" },
                snippet: "Legal sign-off: “Needs work.”. Create a new revision to fix it."
            },
            {
                type: "rejected",
                recipientId: REQUESTER.id,
                actor: { id: REQUESTER.id, displayName: "Legal sign-off", type: "ai" },
                snippet:
                    "Rejected at Legal sign-off. Create a new revision to fix it, then request a new review."
            }
        ]);
    });

    it("names the person in a rejection without a comment (D126)", async () => {
        const { created, reject } = setup();

        await reject(REVIEWER, null);

        expect(created[0]?.snippet).toBe(
            "Rejected at Legal sign-off by Rob Reviewer. Create a new revision to fix it, then request a new review."
        );
    });

    it("does not tell a requester about a step they decided themselves", async () => {
        const { created, approve, reject } = setup();

        await approve(REQUESTER);
        await reject(REQUESTER);

        expect(created).toEqual([]);
    });
    it("checks the requester's read access with the review, once per decision", async () => {
        const { readFilter, approve, reject } = setup();

        await approve(REVIEWER);
        await reject(REVIEWER);

        expect(readFilter.calls).toEqual([
            { review, recipientIds: [REQUESTER.id] },
            { review, recipientIds: [REQUESTER.id] }
        ]);
    });

    it("stores nothing for a requester who can no longer read the content", async () => {
        const { created, readFilter, logger, approve, reject } = setup();
        readFilter.readable.clear();

        await approve(REVIEWER);
        await reject(REVIEWER);

        expect(created).toEqual([]);
        expect(logger.errors).toEqual([]);
    });

    it("never fails the decision when the read check throws: logs code and name only", async () => {
        const { created, readFilter, logger, approve, reject } = setup();
        readFilter.mode = "throw";

        await expect(approve(REVIEWER)).resolves.toBeUndefined();
        await expect(reject(REVIEWER)).resolves.toBeUndefined();

        expect(created).toEqual([]);
        expect(logger.errors).toEqual([
            {
                message: APPROVED_TEXT,
                fields: {
                    errorCode: undefined,
                    errorName: "Error",
                    reviewId: "review-1",
                    recipientId: REQUESTER.id
                }
            },
            {
                message: REJECTED_TEXT,
                fields: {
                    errorCode: undefined,
                    errorName: "Error",
                    reviewId: "review-1",
                    recipientId: REQUESTER.id
                }
            }
        ]);
        expect(JSON.stringify(logger.errors)).not.toContain(SECRET);
    });

    it("never fails the decision when storing the notification throws", async () => {
        const { createMode, logger, approve, reject } = setup();
        createMode.throws = true;

        await expect(approve(REVIEWER)).resolves.toBeUndefined();
        await expect(reject(REVIEWER)).resolves.toBeUndefined();

        expect(logger.errors.map(item => item.message)).toEqual([APPROVED_TEXT, REJECTED_TEXT]);
        expect(JSON.stringify(logger.errors)).not.toContain(SECRET);
    });
});
