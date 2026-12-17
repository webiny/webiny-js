import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";
import { createChangeReview } from "~tests/api/__helpers/changeNotificationReviews.js";
import { NotificationRecipients } from "~/api/domain/notifications/NotificationRecipients.js";
import type { Actor } from "~/api/domain/review/types.js";

const OTHER: Actor = { type: "user", id: "user-other", displayName: "Olga Other" };
const AI: Actor = { type: "ai", id: requester.id, displayName: "AI check" };
const AUTOMATION: Actor = { type: "automation", id: requester.id, displayName: "Link checker" };

describe("NotificationRecipients.forReviewChange", () => {
    it("returns the requester and the current owner, requester first", () => {
        expect(NotificationRecipients.forReviewChange(createChangeReview(), OTHER)).toEqual([
            "user-requester",
            "user-reviewer"
        ]);
    });

    it("returns the requester alone when no user owns the step", () => {
        expect(NotificationRecipients.forReviewChange(createChangeReview(null), OTHER)).toEqual([
            "user-requester"
        ]);
    });

    it("returns a person once when the requester owns the step", () => {
        const review = createChangeReview(requester.id);

        expect(NotificationRecipients.forReviewChange(review, OTHER)).toEqual(["user-requester"]);
    });

    it("drops the actor when the actor is the requester as a user", () => {
        expect(NotificationRecipients.forReviewChange(createChangeReview(), requester)).toEqual([
            "user-reviewer"
        ]);
    });

    it("drops the actor when the actor is the owner as a user", () => {
        expect(NotificationRecipients.forReviewChange(createChangeReview(), reviewer)).toEqual([
            "user-requester"
        ]);
    });

    it("returns nobody when the one person is also the acting user", () => {
        const review = createChangeReview(requester.id);

        expect(NotificationRecipients.forReviewChange(review, requester)).toEqual([]);
    });

    it.each([
        { name: "an AI", actor: AI },
        { name: "an automation", actor: AUTOMATION }
    ])(
        "keeps the requester when $name acts, because it carries the requester's id",
        ({ actor }) => {
            expect(NotificationRecipients.forReviewChange(createChangeReview(), actor)).toEqual([
                "user-requester",
                "user-reviewer"
            ]);
        }
    );

    it("never returns an empty id", () => {
        const review = createChangeReview("");
        review.createdBy.id = "";

        expect(NotificationRecipients.forReviewChange(review, OTHER)).toEqual([]);
    });

    it("does not change the review", () => {
        const review = createChangeReview();
        const before = structuredClone(review);

        NotificationRecipients.forReviewChange(review, requester);

        expect(review).toEqual(before);
    });
});

describe("NotificationRecipients.groupPool", () => {
    it("returns no groups for no recipients", () => {
        expect(NotificationRecipients.groupPool([])).toEqual([]);
    });

    it("groups recipients by team set, in the order the groups first appear", () => {
        const anna = { id: "anna", displayName: "Anna", teamIds: ["legal"] };
        const bob = { id: "bob", displayName: "Bob", teamIds: ["legal", "marketing"] };
        const cara = { id: "cara", displayName: "Cara", teamIds: ["legal"] };
        const dan = { id: "dan", displayName: "Dan", teamIds: [] };

        expect(NotificationRecipients.groupPool([anna, bob, cara, dan])).toEqual([
            { teamIds: ["legal"], recipients: [anna, cara] },
            { teamIds: ["legal", "marketing"], recipients: [bob] },
            { teamIds: [], recipients: [dan] }
        ]);
    });

    it("treats a set in another order or with a repeated id as the same set", () => {
        const anna = { id: "anna", teamIds: ["legal", "marketing"] };
        const bob = { id: "bob", teamIds: ["marketing", "legal", "legal"] };

        expect(NotificationRecipients.groupPool([anna, bob])).toEqual([
            { teamIds: ["legal", "marketing"], recipients: [anna, bob] }
        ]);
    });

    it("does not change its input", () => {
        const recipients = [{ id: "anna", teamIds: ["b", "a"] }];
        const copy = structuredClone(recipients);

        NotificationRecipients.groupPool(recipients);

        expect(recipients).toEqual(copy);
    });
});
