import type { Actor } from "@webiny/api-workflows/domain/review/types.js";
import type { ReviewData } from "@webiny/api-workflows/domain/review/types.js";
import type { ReviewStepChange } from "@webiny/api-workflows/domain/review/facts.js";

/**
 * Reviews and facts as the workflows app publishes them, with only the fields capture reads filled
 * in. The rest of `ReviewData` (assignment, workflow snapshot, target context) is irrelevant to
 * capture and left out.
 */
export class ReviewFixture {
    static readonly REVIEWER: Actor = {
        type: "user",
        id: "reviewer-1",
        displayName: "Grace Reviewer",
        identityType: "admin"
    };

    static readonly AI: Actor = { type: "ai", id: "requester-1", displayName: "Linus Requester" };

    static review(overrides: Partial<ReviewData> = {}): ReviewData {
        return {
            id: "review-1",
            model: "cms.article",
            targetId: "abc",
            targetRevisionId: "abc#0003",
            state: "inProgress",
            lastChangedOn: "2026-12-10T10:00:00.000Z",
            steps: [
                { id: "s1", title: "Editorial", state: "approved", comment: "Fine by me" },
                { id: "s2", title: "Legal", state: "inReview", comment: null }
            ],
            ...overrides
        } as ReviewData;
    }

    static change(stepId: string): ReviewStepChange {
        return { stepId, fromState: "inReview", toState: "approved" };
    }

    static base(actor: Actor = ReviewFixture.REVIEWER) {
        return { occurredOn: "2026-12-10T10:00:00.000Z", actor };
    }
}
