import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RoutingCandidates } from "~/api/domain/routing/RoutingCandidates.js";
import { ROUTING_SKIP_REASONS } from "~/api/domain/routing/reasons.js";

const ANNA = { id: "user-anna", displayName: "Anna" };
const BOB = { id: "user-bob", displayName: "Bob" };
const CARA = { id: "user-cara", displayName: "Cara" };
const CANDIDATES = [ANNA, BOB, CARA];

const ids = (users: typeof CANDIDATES): string[] => users.map(user => user.id);

describe("RoutingCandidates.orderRoundRobin", () => {
    it("starts with the first candidate without a last assignee", () => {
        expect(ids(RoutingCandidates.orderRoundRobin(CANDIDATES, null))).toEqual([
            ANNA.id,
            BOB.id,
            CARA.id
        ]);
    });

    it("starts after the last assignee by user id and wraps around", () => {
        expect(ids(RoutingCandidates.orderRoundRobin(CANDIDATES, BOB.id))).toEqual([
            CARA.id,
            ANNA.id,
            BOB.id
        ]);
        expect(ids(RoutingCandidates.orderRoundRobin(CANDIDATES, CARA.id))).toEqual([
            ANNA.id,
            BOB.id,
            CARA.id
        ]);
    });

    it("keeps the position of a last assignee who is no longer a candidate", () => {
        expect(ids(RoutingCandidates.orderRoundRobin(CANDIDATES, "user-bea"))).toEqual([
            BOB.id,
            CARA.id,
            ANNA.id
        ]);
        expect(ids(RoutingCandidates.orderRoundRobin(CANDIDATES, "user-zed"))).toEqual([
            ANNA.id,
            BOB.id,
            CARA.id
        ]);
    });

    it("does not change its input", () => {
        const input = [...CANDIDATES];

        RoutingCandidates.orderRoundRobin(input, ANNA.id);

        expect(input).toEqual(CANDIDATES);
    });
});

describe("RoutingCandidates.orderLeastLoaded", () => {
    it("puts the fewest reviews first", () => {
        const loads = new Map([
            [ANNA.id, 2],
            [BOB.id, 1]
        ]);

        expect(ids(RoutingCandidates.orderLeastLoaded(CANDIDATES, loads, new Map()))).toEqual([
            CARA.id,
            BOB.id,
            ANNA.id
        ]);
    });

    it("breaks ties by the least recent assignment, never assigned first, then by id", () => {
        const lastAssignedOn = new Map([
            [ANNA.id, "2026-10-09T11:00:00.000Z"],
            [BOB.id, "2026-10-09T10:00:00.000Z"]
        ]);

        expect(
            ids(RoutingCandidates.orderLeastLoaded(CANDIDATES, new Map(), lastAssignedOn))
        ).toEqual([CARA.id, BOB.id, ANNA.id]);
        expect(ids(RoutingCandidates.orderLeastLoaded(CANDIDATES, new Map(), new Map()))).toEqual([
            ANNA.id,
            BOB.id,
            CARA.id
        ]);
    });
});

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
