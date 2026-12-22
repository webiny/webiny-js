import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Identity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ActivityActor } from "~/api/domain/ActivityActor.js";

const identity = (displayName: string | undefined) => {
    return { id: "u-1", type: "admin", displayName } as unknown as Identity;
};

describe("ActivityActor", () => {
    it("takes an identity's id, type and name", () => {
        const actor = ActivityActor.fromIdentity(identity("Ada Editor"));

        expect(actor.toDto()).toEqual({ id: "u-1", type: "admin", displayName: "Ada Editor" });
    });

    it("gives an identity without a name an empty one", () => {
        const actor = ActivityActor.fromIdentity(identity(undefined));

        expect(actor.displayName).toBe("");
    });

    it("types a review user by their identity type", () => {
        const actor = ActivityActor.fromReviewActor({
            id: "u-2",
            type: "user",
            identityType: "api-key",
            displayName: "Deploy Key"
        });

        expect(actor.toDto()).toEqual({ id: "u-2", type: "api-key", displayName: "Deploy Key" });
    });

    it("types an AI or automation step by what it is", () => {
        const actor = ActivityActor.fromReviewActor({
            id: "step-1",
            type: "ai",
            displayName: "Reviewer AI"
        });

        expect(actor.type).toBe("ai");
    });

    it("reads a stored actor without a name back with an empty one", () => {
        const actor = ActivityActor.fromStored({ id: "u-3", type: "admin", displayName: null });

        expect(actor.toDto()).toEqual({ id: "u-3", type: "admin", displayName: "" });
    });
});
