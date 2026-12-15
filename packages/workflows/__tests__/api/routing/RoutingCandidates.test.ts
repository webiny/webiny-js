import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RoutingCandidates } from "~/api/domain/routing/RoutingCandidates.js";
import { ROUTING_SKIP_REASONS } from "~/api/domain/routing/reasons.js";

describe("RoutingCandidates.skipReason", () => {
    const params = {
        userId: "user-bob",
        requesterId: "user-requester",
        memberIds: ["user-bob", "user-requester"],
        exclusions: []
    };

    it("checks the requester, then membership, then exclusions", () => {
        expect(RoutingCandidates.skipReason(params)).toBeNull();
        expect(RoutingCandidates.skipReason({ ...params, userId: "user-requester" })).toBe(
            ROUTING_SKIP_REASONS.requester
        );
        expect(RoutingCandidates.skipReason({ ...params, memberIds: ["user-requester"] })).toBe(
            ROUTING_SKIP_REASONS.notMember
        );
        expect(
            RoutingCandidates.skipReason({
                ...params,
                exclusions: [{ userId: "user-bob", reason: "On leave until May" }]
            })
        ).toBe(ROUTING_SKIP_REASONS.excluded);
    });
});
