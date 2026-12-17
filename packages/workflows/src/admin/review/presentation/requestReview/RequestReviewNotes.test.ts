// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RequestReviewNotes } from "./RequestReviewNotes.js";

describe("RequestReviewNotes.joinTeamNames", () => {
    it("joins zero, one, two and three names", () => {
        expect(RequestReviewNotes.joinTeamNames([])).toBe("");
        expect(RequestReviewNotes.joinTeamNames(["Editors"])).toBe("Editors");
        expect(RequestReviewNotes.joinTeamNames(["Editors", "Legal"])).toBe("Editors and Legal");
        expect(RequestReviewNotes.joinTeamNames(["Editors", "Legal", "Sales"])).toBe(
            "Editors, Legal and Sales"
        );
    });
});

describe("RequestReviewNotes.nobodyEligible", () => {
    const TAIL = "other than you can review this step. Ask a workflow manager to add reviewers.";

    it("keeps the plain sentence when the step has no team names", () => {
        expect(RequestReviewNotes.nobodyEligible([])).toBe(`Nobody ${TAIL}`);
    });

    it("names one, two and three teams", () => {
        expect(RequestReviewNotes.nobodyEligible(["Editors"])).toBe(`Nobody in Editors ${TAIL}`);
        expect(RequestReviewNotes.nobodyEligible(["Editors", "Legal"])).toBe(
            `Nobody in Editors and Legal ${TAIL}`
        );
        expect(RequestReviewNotes.nobodyEligible(["A", "B", "C"])).toBe(
            `Nobody in A, B and C ${TAIL}`
        );
    });
});
