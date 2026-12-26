import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RoutingCandidateOrder } from "~/api/domain/routing/RoutingCandidateOrder.js";

const ANNA = { id: "user-anna", displayName: "Anna" };
const BOB = { id: "user-bob", displayName: "Bob" };
const CARA = { id: "user-cara", displayName: "Cara" };
const CANDIDATES = [ANNA, BOB, CARA];

const ids = (users: typeof CANDIDATES): string[] => users.map(user => user.id);

describe("RoutingCandidateOrder.roundRobin", () => {
    it("starts with the first candidate without a last assignee", () => {
        expect(ids(RoutingCandidateOrder.of(CANDIDATES).roundRobin(null))).toEqual([
            ANNA.id,
            BOB.id,
            CARA.id
        ]);
    });

    it("starts after the last assignee by user id and wraps around", () => {
        expect(ids(RoutingCandidateOrder.of(CANDIDATES).roundRobin(BOB.id))).toEqual([
            CARA.id,
            ANNA.id,
            BOB.id
        ]);
        expect(ids(RoutingCandidateOrder.of(CANDIDATES).roundRobin(CARA.id))).toEqual([
            ANNA.id,
            BOB.id,
            CARA.id
        ]);
    });

    it("keeps the position of a last assignee who is no longer a candidate", () => {
        expect(ids(RoutingCandidateOrder.of(CANDIDATES).roundRobin("user-bea"))).toEqual([
            BOB.id,
            CARA.id,
            ANNA.id
        ]);
        expect(ids(RoutingCandidateOrder.of(CANDIDATES).roundRobin("user-zed"))).toEqual([
            ANNA.id,
            BOB.id,
            CARA.id
        ]);
    });

    it("does not change its input", () => {
        const input = [...CANDIDATES];

        RoutingCandidateOrder.of(input).roundRobin(ANNA.id);

        expect(input).toEqual(CANDIDATES);
    });
});

describe("RoutingCandidateOrder.leastLoaded", () => {
    it("puts the fewest reviews first", () => {
        const loads = new Map([
            [ANNA.id, 2],
            [BOB.id, 1]
        ]);

        expect(ids(RoutingCandidateOrder.of(CANDIDATES).leastLoaded(loads, new Map()))).toEqual([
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
            ids(RoutingCandidateOrder.of(CANDIDATES).leastLoaded(new Map(), lastAssignedOn))
        ).toEqual([CARA.id, BOB.id, ANNA.id]);
        expect(ids(RoutingCandidateOrder.of(CANDIDATES).leastLoaded(new Map(), new Map()))).toEqual(
            [ANNA.id, BOB.id, CARA.id]
        );
    });
});
