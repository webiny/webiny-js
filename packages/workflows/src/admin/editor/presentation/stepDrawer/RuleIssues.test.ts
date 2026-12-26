// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { RuleIssue } from "~/admin/editor/model/rules/RuleIssue.js";
import type { RuleErrorVm } from "./abstractions.js";
import { RuleIssues } from "./RuleIssues.js";

describe("countRuleErrors", () => {
    const issue = (overrides: Partial<RuleIssue>): RuleIssue => {
        return {
            ruleId: "r-1",
            index: 0,
            kind: "error",
            field: "target",
            message: "Live error.",
            ...overrides
        };
    };

    const serverError = (overrides: Partial<RuleErrorVm>): RuleErrorVm => {
        return { ruleId: "r-1", field: "target", message: "Server says no.", ...overrides };
    };

    describe("countRuleErrors", () => {
        it("is zero without errors", () => {
            expect(RuleIssues.of([], []).countErrors()).toBe(0);
        });

        it("counts the live errors of every rule, and never a warning", () => {
            const issues = [
                issue({ ruleId: "r-1" }),
                issue({ ruleId: "r-2" }),
                issue({ ruleId: "r-2", kind: "warning", field: "folder" })
            ];

            expect(RuleIssues.of(issues, []).countErrors()).toBe(2);
        });

        it("counts a server error and the live error of the same rule and field once", () => {
            expect(RuleIssues.of([issue({})], [serverError({})]).countErrors()).toBe(1);
        });

        it("counts a server error and a live error of another field of the rule apart", () => {
            const issues = [issue({ field: "requesterTeam" })];

            expect(RuleIssues.of(issues, [serverError({})]).countErrors()).toBe(2);
        });

        it("counts each rule's server error", () => {
            const errors = [serverError({ ruleId: "r-1" }), serverError({ ruleId: "r-2" })];

            expect(RuleIssues.of([], errors).countErrors()).toBe(2);
        });
    });
});

describe("getRuleFieldMessages", () => {
    const issue = (overrides: Partial<RuleIssue>): RuleIssue => {
        return {
            ruleId: "rule-1",
            index: 0,
            kind: "error",
            field: "target",
            message: "Choose who this rule assigns to.",
            ...overrides
        };
    };

    const serverError = (overrides: Partial<RuleErrorVm>): RuleErrorVm => {
        return { ruleId: "rule-1", field: "target", message: "Server says no.", ...overrides };
    };

    describe("getRuleFieldMessages", () => {
        it("has no message, no error and no warning for a clean rule", () => {
            expect(RuleIssues.of([], []).fieldMessages()).toEqual({
                target: null,
                requesterUser: null,
                requesterTeam: null,
                folder: null,
                hasError: false,
                warnings: []
            });
        });

        it("puts a live error on its field and marks the rule as holding an error", () => {
            const messages = RuleIssues.of([issue({})], []).fieldMessages();

            expect(messages.target).toBe("Choose who this rule assigns to.");
            expect(messages.requesterUser).toBeNull();
            expect(messages.hasError).toBe(true);
        });

        it("lets a server error replace the live error of the same field instead of doubling it", () => {
            const messages = RuleIssues.of(
                [issue({ message: "Ivan Horvat is no longer in the reviewing teams." })],
                [serverError({ message: "The target user is not a member of the step's teams." })]
            ).fieldMessages();

            expect(messages.target).toBe("The target user is not a member of the step's teams.");
        });

        it("keeps a live error of one field next to a server error of another", () => {
            const messages = RuleIssues.of(
                [issue({ field: "requesterTeam", message: "The team was deleted." })],
                [serverError({ field: "folder", message: "The folder is invalid." })]
            ).fieldMessages();

            expect(messages.requesterTeam).toBe("The team was deleted.");
            expect(messages.folder).toBe("The folder is invalid.");
            expect(messages.target).toBeNull();
            expect(messages.hasError).toBe(true);
        });

        it("lists the warnings in order without a prefix and does not mark them as an error", () => {
            const messages = RuleIssues.of(
                [
                    issue({
                        kind: "warning",
                        field: "requesterTeam",
                        message: "The team was deleted."
                    }),
                    issue({
                        kind: "warning",
                        field: "folder",
                        message: "The folder no longer exists."
                    })
                ],
                []
            ).fieldMessages();

            expect(messages.warnings).toEqual([
                "The team was deleted.",
                "The folder no longer exists."
            ]);
            expect(messages.requesterTeam).toBeNull();
            expect(messages.folder).toBeNull();
            expect(messages.hasError).toBe(false);
        });
    });
});

describe("drawerRuleLines", () => {
    const issue = (overrides: Partial<RuleIssue>): RuleIssue => {
        return {
            ruleId: "r-1",
            index: 0,
            kind: "error",
            field: "target",
            message: "The assigned user was deleted.",
            ...overrides
        };
    };

    const serverError = (overrides: Partial<RuleErrorVm>): RuleErrorVm => {
        return { ruleId: "r-1", field: "target", message: "Server says no.", ...overrides };
    };

    describe("dropOverriddenIssues", () => {
        it("drops the live error of the rule and field a server error names, and keeps the rest", () => {
            const issues = [
                issue({ ruleId: "r-1", field: "target", message: "Live error." }),
                issue({
                    ruleId: "r-1",
                    field: "folder",
                    kind: "warning",
                    message: "Live warning."
                }),
                issue({ ruleId: "r-2", field: "target", message: "Other rule." })
            ];

            const kept = RuleIssues.of(issues, [
                serverError({ ruleId: "r-1", field: "target" })
            ]).withoutOverridden();

            expect(kept.map(item => item.message)).toEqual(["Live warning.", "Other rule."]);
        });

        it("never drops a warning, even for the same rule and field", () => {
            const warning = issue({ kind: "warning", field: "folder", message: "Folder is gone." });

            const kept = RuleIssues.of(
                [warning],
                [serverError({ field: "folder" })]
            ).withoutOverridden();

            expect(kept).toEqual([warning]);
        });

        it("returns the issues as they are when there is no server error", () => {
            const issues = [issue({})];

            expect(RuleIssues.of(issues, []).withoutOverridden()).toEqual(issues);
        });
    });

    describe("getRuleLines", () => {
        it("prefixes every line with the rule's position, server errors before live issues, with severity and rule id", () => {
            const lines = RuleIssues.of(
                [
                    issue({ ruleId: "r-c", message: "Third." }),
                    issue({ ruleId: "r-b", kind: "warning", message: "Second warning." })
                ],
                [serverError({ ruleId: "r-b", message: "Second error." })]
            ).lines(["r-a", "r-b", "r-c"]);

            expect(lines).toEqual([
                { text: "Rule 2: Second error.", severity: "error", ruleId: "r-b" },
                { text: "Rule 2: Second warning.", severity: "warning", ruleId: "r-b" },
                { text: "Rule 3: Third.", severity: "error", ruleId: "r-c" }
            ]);
        });

        it("puts a rule's errors before its warnings, whatever the order of the issues", () => {
            const lines = RuleIssues.of(
                [
                    issue({ kind: "warning", field: "folder", message: "Folder gone." }),
                    issue({ kind: "error", field: "target", message: "Target gone." })
                ],
                []
            ).lines(["r-1"]);

            expect(lines.map(line => line.text)).toEqual([
                "Rule 1: Target gone.",
                "Rule 1: Folder gone."
            ]);
        });

        it("skips a rule that is not in the list and gives nothing for no rules", () => {
            const gone = RuleIssues.of(
                [issue({ ruleId: "r-gone" })],
                [serverError({ ruleId: "r-gone" })]
            );

            expect(gone.lines(["r-a"])).toEqual([]);
            expect(RuleIssues.of([], []).lines([])).toEqual([]);
        });
    });
});
