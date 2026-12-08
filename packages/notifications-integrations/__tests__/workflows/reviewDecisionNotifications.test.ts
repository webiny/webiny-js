import { describe, expect, it } from "vitest";
import { Container, Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ReviewRecipientReadFilter } from "@webiny/api-workflows/features/notifications/ReviewRecipientReadFilter/index.js";
import { CreateNotificationUseCase } from "@webiny/notifications/api/features/CreateNotification/index.js";
import { WorkflowModelParserService } from "@webiny/api-workflows/features/model/WorkflowModelParserService/index.js";
import {
    ReviewApprovedEventHandler,
    ReviewStepApprovedEventHandler
} from "@webiny/api-workflows/features/review/ApproveReviewStep/index.js";
import { ReviewStepRejectedEventHandler } from "@webiny/api-workflows/features/review/RejectReviewStep/index.js";
import type { Actor, ReviewData } from "@webiny/api-workflows/domain/review/types.js";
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

const SECRET = "SECRET-TOKEN-4711";
const APPROVED_TEXT = "Could not store a workflow approval notification in the inbox.";
const REJECTED_TEXT = "Could not store a workflow rejection notification in the inbox.";

interface LoggedError {
    fields: Record<string, unknown>;
    message: string;
}

class RecordingLogger {
    public readonly errors: LoggedError[] = [];

    public error(fields: Record<string, unknown>, message: string): void {
        this.errors.push({ fields, message });
    }
}

/** Lets the users in `readable` read the content; throws when `mode` is "throw". */
class FakeReadFilter implements ReviewRecipientReadFilter.Interface {
    public readonly readable = new Set<string>([REQUESTER.id]);
    public readonly calls: ReviewRecipientReadFilter.Params[] = [];
    public mode: "ok" | "throw" = "ok";

    public async filter(
        params: ReviewRecipientReadFilter.Params
    ): Promise<ReviewRecipientReadFilter.User[]> {
        this.calls.push(params);
        if (this.mode === "throw") {
            throw new Error(`The read filter crashed ${SECRET}.`);
        }
        return params.recipientIds
            .filter(id => this.readable.has(id))
            .map(id => ({ id, email: `${id}@webiny.test`, displayName: id, teams: [] }));
    }
}

const setup = () => {
    const created: CreateNotificationUseCase.Input[] = [];
    const createMode = { throws: false };
    const readFilter = new FakeReadFilter();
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
    const [approved] = container.resolveAll(ReviewApprovedEventHandler);
    const [rejected] = container.resolveAll(ReviewStepRejectedEventHandler);
    const approve = (actor: Actor) => {
        const fact = {
            type: "approved" as const,
            occurredOn: "2026-10-25T10:00:00.000Z",
            actor
        };
        return approved.handle({
            payload: { review, fact }
        } as ReviewApprovedEventHandler.Event);
    };
    const reject = (actor: Actor, comment: string | null = "Needs work.") => {
        const fact = {
            type: "stepRejected" as const,
            occurredOn: "2026-10-25T10:00:00.000Z",
            actor,
            change: {
                stepId: "legal",
                fromState: "inReview" as const,
                toState: "rejected" as const
            },
            comment
        };
        return rejected.handle({
            payload: { review, fact }
        } as ReviewStepRejectedEventHandler.Event);
    };
    return { container, created, createMode, readFilter, logger, approve, reject };
};

describe("review decision inbox notifications", () => {
    it("only registers a review-level approval handler, no per-step one", () => {
        const { container } = setup();

        expect(container.resolveAll(ReviewStepApprovedEventHandler)).toEqual([]);
        expect(container.resolveAll(ReviewApprovedEventHandler)).toHaveLength(1);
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
