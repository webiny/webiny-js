// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createReviewStep } from "~/admin/editor/testing/draftFixtures.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import { EditorStepCards } from "./EditorStepCards.js";
import type { StepCardParams } from "./EditorStepCards.js";

const params = (overrides: Partial<StepCardParams> = {}): StepCardParams => {
    return {
        step: createReviewStep(),
        index: 0,
        count: 1,
        typeLabel: "People",
        summary: "Editors",
        details: [],
        warnings: [],
        errors: [],
        ruleIds: [],
        readOnly: false,
        ...overrides
    };
};

describe("buildStepCardVm", () => {
    it("numbers the card from its index and passes the texts through", () => {
        expect(EditorStepCards.build(params({ index: 2, count: 4 }))).toEqual({
            id: "step-1",
            number: 3,
            title: "Legal sign-off",
            color: "var(--color-primary-500)",
            typeLabel: "People",
            type: "review",
            summary: "Editors",
            details: [],
            description: null,
            readOnly: false,
            warnings: [],
            error: null,
            errorIndex: 0,
            canMoveUp: true,
            canMoveDown: true
        });
    });

    it("cannot move the first card up or the last card down", () => {
        const first = EditorStepCards.build(params({ index: 0, count: 3 }));
        const last = EditorStepCards.build(params({ index: 2, count: 3 }));
        const only = EditorStepCards.build(params({ index: 0, count: 1 }));

        expect([first.canMoveUp, first.canMoveDown]).toEqual([false, true]);
        expect([last.canMoveUp, last.canMoveDown]).toEqual([true, false]);
        expect([only.canMoveUp, only.canMoveDown]).toEqual([false, false]);
    });

    it("says Untitled step and uses the neutral colour for empty values", () => {
        const card = EditorStepCards.build(
            params({ step: createReviewStep({ title: " ", color: "" }) })
        );

        expect(card.title).toBe("Untitled step");
        expect(card.color).toBe("var(--color-neutral-500)");
    });

    it("shows the first error of the step as the strip", () => {
        const card = EditorStepCards.build(
            params({
                errors: [
                    { field: "title", message: "Enter a title for this step.", ruleId: null },
                    {
                        field: "color",
                        message: "Enter a hex colour, e.g. #3B6FD4.",
                        ruleId: null
                    }
                ]
            })
        );

        expect(card.error).toBe("Enter a title for this step.");
    });

    it("prefixes the strip of a rule error with the rule's current position (R303)", () => {
        const errors = [
            {
                field: "config.assignment.rules.target",
                message: "Choose who this rule assigns to.",
                ruleId: "r-b"
            }
        ];

        const before = EditorStepCards.build(params({ errors, ruleIds: ["r-a", "r-b", "r-c"] }));
        const reordered = EditorStepCards.build(params({ errors, ruleIds: ["r-b", "r-c", "r-a"] }));

        expect(before.error).toBe("Rule 2: Choose who this rule assigns to.");
        expect(reordered.error).toBe("Rule 1: Choose who this rule assigns to.");
    });

    it("shows the plain message when the rule is gone or the error names no rule", () => {
        const gone = EditorStepCards.build(
            params({
                errors: [
                    { field: "config.assignment.rules.target", message: "Gone.", ruleId: "r-x" }
                ],
                ruleIds: ["r-a"]
            })
        );
        const none = EditorStepCards.build(
            params({
                errors: [{ field: "config.assignment.rules", message: "Odd.", ruleId: null }],
                ruleIds: ["r-a"]
            })
        );

        expect(gone.error).toBe("Gone.");
        expect(none.error).toBe("Odd.");
    });
    it("carries the read-only flag and the warning lines with their severity", () => {
        const lines: StepWarningLine[] = [
            { text: "Editors has no members.", severity: "warning" },
            { text: "Rule 1: The assigned user was deleted.", severity: "error" }
        ];
        const card = EditorStepCards.build(params({ readOnly: true, warnings: lines }));

        expect(card.readOnly).toBe(true);
        expect(card.warnings).toEqual(lines);
    });

    it("does not show a live error twice when the strip already says it (R299)", () => {
        const card = EditorStepCards.build(
            params({
                ruleIds: ["r1", "r2"],
                warnings: [
                    { text: "Rule 1: Choose who this rule assigns to.", severity: "error" },
                    { text: "Rule 2: The folder no longer exists.", severity: "warning" }
                ],
                errors: [
                    {
                        field: "config.assignment.rules.target",
                        message: "Choose who this rule assigns to.",
                        ruleId: "r1"
                    }
                ]
            })
        );

        expect(card.error).toBe("Rule 1: Choose who this rule assigns to.");
        expect(card.warnings).toEqual([
            { text: "Rule 2: The folder no longer exists.", severity: "warning" }
        ]);
    });

    it("lets a server error replace the live error of its own rule only (R303)", () => {
        const card = EditorStepCards.build(
            params({
                ruleIds: ["r1", "r2"],
                warnings: [
                    {
                        text: "Rule 1: Ana Kovac is no longer in the reviewing teams.",
                        severity: "error"
                    },
                    { text: "Rule 1: The folder no longer exists.", severity: "warning" },
                    { text: "Rule 2: The team was deleted.", severity: "error" }
                ],
                errors: [
                    {
                        field: "config.assignment.rules.target",
                        message: "The target user is not a member of the step's teams.",
                        ruleId: "r1"
                    }
                ]
            })
        );

        expect(card.error).toBe("Rule 1: The target user is not a member of the step's teams.");
        expect(card.warnings).toEqual([
            { text: "Rule 1: The folder no longer exists.", severity: "warning" },
            { text: "Rule 2: The team was deleted.", severity: "error" }
        ]);
    });

    it("places the strip of a rule error at its rule's position among the lines", () => {
        const card = EditorStepCards.build(
            params({
                ruleIds: ["r1", "r2", "r3"],
                warnings: [
                    { text: "Rule 1: Folder gone.", severity: "warning", ruleId: "r1" },
                    { text: "Rule 2: Team gone.", severity: "error", ruleId: "r2" },
                    { text: "Rule 2: Requester team gone.", severity: "warning", ruleId: "r2" },
                    { text: "Rule 3: Folder gone.", severity: "warning", ruleId: "r3" },
                    { text: "Editors has no members.", severity: "warning" }
                ],
                errors: [
                    {
                        field: "config.assignment.rules.target",
                        message: "Server says no.",
                        ruleId: "r2"
                    }
                ]
            })
        );

        // The strip stands where the live error of rule 2 stood: after rule 1, before rule 2's warning.
        expect(card.warnings.map(line => line.text)).toEqual([
            "Rule 1: Folder gone.",
            "Rule 2: Requester team gone.",
            "Rule 3: Folder gone.",
            "Editors has no members."
        ]);
        expect(card.errorIndex).toBe(1);
    });

    it("ends the list with the strip of an error that is not a rule's", () => {
        const card = EditorStepCards.build(
            params({
                ruleIds: ["r1"],
                warnings: [{ text: "Rule 1: Folder gone.", severity: "warning", ruleId: "r1" }],
                errors: [{ field: "title", message: "Enter a title.", ruleId: null }]
            })
        );

        expect(card.errorIndex).toBe(1);
    });

    it("keeps every line when the strip is another field's error", () => {
        const lines: StepWarningLine[] = [
            { text: "Rule 1: The folder no longer exists.", severity: "warning" },
            { text: "Rule 2: The team was deleted.", severity: "error" }
        ];
        const card = EditorStepCards.build(
            params({
                ruleIds: ["r1", "r2"],
                warnings: lines,
                errors: [{ field: "title", message: "Enter a title for this step.", ruleId: null }]
            })
        );

        expect(card.error).toBe("Enter a title for this step.");
        expect(card.warnings).toEqual(lines);
    });

    it("carries the step description, and null for an empty or blank one", () => {
        const step = createReviewStep();
        expect(
            EditorStepCards.build(params({ step: { ...step, description: "About" } })).description
        ).toBe("About");
        expect(
            EditorStepCards.build(params({ step: { ...step, description: "  " } })).description
        ).toBe(null);
        expect(
            EditorStepCards.build(params({ step: { ...step, description: null } })).description
        ).toBe(null);
    });
});
