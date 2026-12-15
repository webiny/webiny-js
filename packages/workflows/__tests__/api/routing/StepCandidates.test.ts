import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { StepCandidate } from "~/api/domain/routing/types.js";
import { StepCandidates } from "~/api/domain/routing/StepCandidates.js";
import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";

const CANDIDATES: StepCandidate[] = [
    {
        id: "user-anna",
        displayName: "Anna",
        teamIds: ["team-a"],
        excluded: true,
        excludedReason: "On leave"
    },
    {
        id: "user-ben",
        displayName: "Ben",
        teamIds: ["team-a"],
        excluded: false,
        excludedReason: null
    },
    {
        id: "user-cara",
        displayName: "Cara",
        teamIds: ["team-a", "team-b"],
        excluded: true,
        excludedReason: "Cannot read this content."
    }
];

const NONE: WorkflowsPermissionSet = { fullAccess: false, editor: false, reassign: false };

describe("StepCandidates.redact", () => {
    it("keeps the reasons for editor, reassign and full access", () => {
        expect(StepCandidates.redact(CANDIDATES, { ...NONE, editor: true })).toEqual(CANDIDATES);
        expect(StepCandidates.redact(CANDIDATES, { ...NONE, reassign: true })).toEqual(CANDIDATES);
        expect(
            StepCandidates.redact(CANDIDATES, { fullAccess: true, editor: true, reassign: true })
        ).toEqual(CANDIDATES);
    });

    it("drops every reason for anyone else and keeps who is excluded, in order", () => {
        expect(StepCandidates.redact(CANDIDATES, NONE)).toEqual([
            {
                id: "user-anna",
                displayName: "Anna",
                teamIds: ["team-a"],
                excluded: true,
                excludedReason: null
            },
            {
                id: "user-ben",
                displayName: "Ben",
                teamIds: ["team-a"],
                excluded: false,
                excludedReason: null
            },
            {
                id: "user-cara",
                displayName: "Cara",
                teamIds: ["team-a", "team-b"],
                excluded: true,
                excludedReason: null
            }
        ]);
    });

    it("does not change the input", () => {
        const input = CANDIDATES.map(candidate => ({ ...candidate }));

        StepCandidates.redact(input, NONE);

        expect(input).toEqual(CANDIDATES);
    });
});
