import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import type { Actor } from "~/api/domain/review/types.js";
import { aiActor } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";

interface Recipient {
    id: string;
    displayName: string;
}

const RITA: Recipient = { id: requester.id, displayName: requester.displayName };
const ROB: Recipient = { id: reviewer.id, displayName: reviewer.displayName };

describe("ReviewActor.aiFor", () => {
    it("carries the requester's id and name with the ai type", () => {
        expect(ReviewActor.aiFor(requester)).toEqual({
            type: "ai",
            id: requester.id,
            displayName: requester.displayName
        });
    });

    it("omits the identity type, even when the requester has one", () => {
        expect(requester.identityType).toBe("admin");
        expect(ReviewActor.aiFor(requester)).not.toHaveProperty("identityType");
    });

    it("does not change the requester", () => {
        const copy = structuredClone(requester);

        ReviewActor.aiFor(requester);

        expect(requester).toEqual(copy);
    });

    it("differs from the automation actor only by its type", () => {
        expect({ ...ReviewActor.aiFor(requester), type: "automation" }).toEqual(
            ReviewActor.automationFor(requester)
        );
        expect(ReviewActor.aiFor(requester).type).not.toBe(
            ReviewActor.automationFor(requester).type
        );
    });
});

describe("ReviewActor.automationFor", () => {
    it("carries the requester's id and name with the automation type", () => {
        expect(ReviewActor.automationFor(requester)).toEqual({
            type: "automation",
            id: requester.id,
            displayName: requester.displayName
        });
    });

    it("omits the identity type, even when the requester has one", () => {
        expect(requester.identityType).toBe("admin");
        expect(ReviewActor.automationFor(requester)).not.toHaveProperty("identityType");
    });

    it("does not change the requester", () => {
        const copy = structuredClone(requester);

        ReviewActor.automationFor(requester);

        expect(requester).toEqual(copy);
    });
});

describe("ReviewActor.toRequesterIdentity", () => {
    it("carries the requester's id, name and identity type", () => {
        const identity = ReviewActor.from({
            ...requester,
            identityType: "user"
        }).toRequesterIdentity();

        expect(identity.id).toBe(requester.id);
        expect(identity.displayName).toBe(requester.displayName);
        expect(identity.type).toBe("user");
    });

    it("falls back to admin without an identity type", () => {
        const { identityType, ...withoutType } = requester;

        expect(identityType).toBeDefined();
        expect(ReviewActor.from(withoutType).toRequesterIdentity().type).toBe("admin");
    });

    it("can access the tenant", () => {
        expect(ReviewActor.from(requester).toRequesterIdentity().context).toMatchObject({
            canAccessTenant: true
        });
    });

    it("does not change the requester", () => {
        const copy = structuredClone(requester);

        ReviewActor.from(requester).toRequesterIdentity();

        expect(requester).toEqual(copy);
    });
});

describe("ReviewActor.nameIn", () => {
    it("is the display name of a user", () => {
        const actor: Actor = { type: "user", id: "user-1", displayName: "Rob Reviewer" };

        expect(ReviewActor.from(actor).nameIn("Legal review")).toBe("Rob Reviewer");
    });

    it("reads 'A user' for a blank or whitespace-only user name", () => {
        const blank: Actor = { type: "user", id: "user-1", displayName: "" };
        const spaces: Actor = { type: "user", id: "user-1", displayName: "   " };

        expect(ReviewActor.from(blank).nameIn("Legal review")).toBe("A user");
        expect(ReviewActor.from(spaces).nameIn("Legal review")).toBe("A user");
    });

    it("trims the display name of a user", () => {
        const actor: Actor = { type: "user", id: "user-1", displayName: "  Rob Reviewer " };

        expect(ReviewActor.from(actor).nameIn("Legal review")).toBe("Rob Reviewer");
    });

    it("is the step title for an AI actor, never the model's name", () => {
        const actor: Actor = { type: "ai", id: "user-requester", displayName: "claude-sonnet-5" };

        expect(ReviewActor.from(actor).nameIn("Brand check")).toBe("Brand check");
    });

    it("is the step title for an automation actor, never the automation's name", () => {
        const actor: Actor = {
            type: "automation",
            id: "user-requester",
            displayName: "Link checker v2"
        };

        expect(ReviewActor.from(actor).nameIn("Check links")).toBe("Check links");
    });
});

describe("ReviewActor.withoutSelf", () => {
    it("drops the recipient who is the acting user", () => {
        expect(ReviewActor.from(reviewer).withoutSelf([RITA, ROB])).toEqual([RITA]);
    });

    it("keeps everybody when the acting user is not a recipient", () => {
        expect(ReviewActor.from(reviewer).withoutSelf([RITA])).toEqual([RITA]);
    });

    it("keeps the requester when an AI actor carries the requester's id", () => {
        expect(aiActor.id).toBe(requester.id);

        expect(ReviewActor.from(aiActor).withoutSelf([RITA, ROB])).toEqual([RITA, ROB]);
    });

    it("keeps the requester when an automation actor carries the requester's id", () => {
        const automation: Actor = {
            type: "automation",
            id: requester.id,
            displayName: "Link checker"
        };

        expect(ReviewActor.from(automation).withoutSelf([RITA, ROB])).toEqual([RITA, ROB]);
    });

    it("drops the requester when the requester acts as a user", () => {
        expect(ReviewActor.from(requester).withoutSelf([RITA, ROB])).toEqual([ROB]);
    });

    it("returns a new array and leaves the input alone", () => {
        const recipients = [RITA, ROB];

        const kept = ReviewActor.from(aiActor).withoutSelf(recipients);
        const dropped = ReviewActor.from(reviewer).withoutSelf(recipients);

        expect(kept).not.toBe(recipients);
        expect(dropped).not.toBe(recipients);
        expect(recipients).toEqual([RITA, ROB]);
    });

    it("keeps the shape of the recipients", () => {
        const withExtra = [{ id: "user-1", displayName: "One", extra: true }];

        const kept = ReviewActor.from(reviewer).withoutSelf(withExtra);

        expect(kept[0].extra).toBe(true);
    });

    it("returns an empty list for no recipients", () => {
        expect(ReviewActor.from(reviewer).withoutSelf([])).toEqual([]);
    });
});
