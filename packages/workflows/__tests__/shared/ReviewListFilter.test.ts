import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewListFilter } from "~/shared/review/ReviewListFilter.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";

const ALL_SCOPES: ReviewListScope[] = ["assignedToMe", "pool", "teamInReview", "myRequests", "all"];
const ALL_STATES: ReviewListState[] = ["all", "inReview", "failed", "approved", "rejected"];

describe("ReviewListFilter.isEmpty (B2 design 1)", () => {
    const EMPTY: string[] = [
        "pool×failed",
        "pool×approved",
        "pool×rejected",
        "assignedToMe×failed",
        "teamInReview×failed"
    ];
    const PAIRS = ALL_SCOPES.flatMap(scope =>
        ALL_STATES.map(state => ({
            scope,
            state,
            expected: EMPTY.includes(`${scope}×${state}`)
        }))
    );

    it.each(PAIRS)("$scope × $state -> $expected", ({ scope, state, expected }) => {
        expect(ReviewListFilter.from(scope, state).isEmpty()).toBe(expected);
    });
});

describe("ReviewListFilter.defaultSort", () => {
    const PAIRS = ALL_SCOPES.flatMap(scope =>
        ALL_STATES.map(state => {
            const oldestFirst =
                scope === "pool" ||
                (scope !== "myRequests" && (state === "inReview" || state === "failed"));
            let expected: ReviewListSort = "lastChangedOn_DESC";
            if (oldestFirst) {
                expected = "lastChangedOn_ASC";
            }
            return { scope, state, expected };
        })
    );

    it.each(PAIRS)("$scope × $state -> $expected", ({ scope, state, expected }) => {
        expect(ReviewListFilter.from(scope, state).defaultSort()).toBe(expected);
    });
});
