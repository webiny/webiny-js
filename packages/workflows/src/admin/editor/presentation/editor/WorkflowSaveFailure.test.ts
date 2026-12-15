// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DomainErrorData } from "@webiny/feature/admin";
import { WorkflowSaveFailure } from "./WorkflowSaveFailure.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import { createAiStep } from "~/admin/editor/testing/draftFixtures.js";
import { createReviewStep } from "~/admin/editor/testing/draftFixtures.js";
import { createRoutingStep } from "~/admin/editor/testing/routingStepFixtures.js";
import { createStoredRule } from "~/admin/editor/testing/routingStepFixtures.js";
import { EditorStepDraft } from "~/admin/editor/model/EditorStepDraft.js";
import { RoutingRuleList } from "~/admin/editor/model/rules/RoutingRuleList.js";
import { RuleIssues } from "~/admin/editor/presentation/stepDrawer/RuleIssues.js";
import type { ValidationFailure } from "./WorkflowSaveFailure.js";

const operationError = (
    code: string,
    data: DomainErrorData | null = null,
    message = "Failed."
): DomainError => {
    return new DomainError({ message, code, data });
};

describe("mapSaveError", () => {
    it("reads the validation data", () => {
        const error = operationError(
            "Workflows/Workflow/ValidationError",
            { stepId: "step-1", field: "config.teams", workflowId: null },
            "Step needs a team."
        );

        expect(WorkflowSaveFailure.map(error)).toEqual({
            kind: "validation",
            message: "Step needs a team.",
            stepId: "step-1",
            field: "config.teams",
            workflowId: null,
            ruleId: null
        });
    });

    it("reads the other workflow's id of a duplicate-model error", () => {
        const error = operationError("Workflows/Workflow/ValidationError", {
            stepId: null,
            field: "models",
            workflowId: "workflow-9"
        });

        expect(WorkflowSaveFailure.map(error)).toMatchObject({
            kind: "validation",
            stepId: null,
            field: "models",
            workflowId: "workflow-9"
        });
    });

    it("treats missing or malformed validation data as nulls", () => {
        expect(
            WorkflowSaveFailure.map(operationError("Workflows/Workflow/ValidationError"))
        ).toMatchObject({
            kind: "validation",
            stepId: null,
            field: null,
            workflowId: null
        });
        const malformed = operationError("Workflows/Workflow/ValidationError", {
            stepId: 5,
            field: {},
            workflowId: ""
        });
        expect(WorkflowSaveFailure.map(malformed)).toMatchObject({
            stepId: null,
            field: null,
            workflowId: null
        });
    });

    it("names who saved the newer version of a conflict, else Someone", () => {
        const named = operationError("Workflows/Workflow/Conflict", {
            savedOn: "2026-10-18T10:00:00.000Z",
            savedBy: { id: "user-2", displayName: "Grace Hopper" }
        });
        const anonymous = operationError("Workflows/Workflow/Conflict", { savedOn: "x" });
        const empty = operationError("Workflows/Workflow/Conflict", {
            savedBy: { displayName: "" }
        });

        expect(WorkflowSaveFailure.map(named)).toEqual({
            kind: "conflict",
            savedByName: "Grace Hopper"
        });
        expect(WorkflowSaveFailure.map(anonymous)).toEqual({
            kind: "conflict",
            savedByName: "Someone"
        });
        expect(WorkflowSaveFailure.map(empty)).toEqual({
            kind: "conflict",
            savedByName: "Someone"
        });
    });

    it("maps NotFound", () => {
        expect(
            WorkflowSaveFailure.map(operationError("Workflows/Workflow/NotFound", { id: "w" }))
        ).toEqual({
            kind: "notFound"
        });
    });

    it("maps every other server error to its message", () => {
        const persistence = operationError(
            "Workflows/Workflow/PersistenceError",
            null,
            "Disk full."
        );
        const unknown = operationError("Something/Else", null, "Odd.");

        expect(WorkflowSaveFailure.map(persistence)).toEqual({
            kind: "server",
            message: "Disk full."
        });
        expect(WorkflowSaveFailure.map(unknown)).toEqual({ kind: "server", message: "Odd." });
    });

    it("maps a failure without a code of the API to a transport failure", () => {
        expect(WorkflowSaveFailure.map(new DomainError({ message: "Failed to fetch" }))).toEqual({
            kind: "transport"
        });
        expect(WorkflowSaveFailure.map(DomainError.from("boom"))).toEqual({ kind: "transport" });
    });

    it("reads the rule id of a validation error, null when the server sends none", () => {
        const withRule = WorkflowSaveFailure.map(
            operationError(
                "Workflows/Workflow/ValidationError",
                {
                    stepId: "step-1",
                    field: "config.assignment.rules.target",
                    workflowId: null,
                    ruleId: "r-1"
                },
                "The target team is not one of the step's reviewing teams."
            )
        );
        const withoutRule = WorkflowSaveFailure.map(
            operationError(
                "Workflows/Workflow/ValidationError",
                { stepId: "step-1", field: "title", workflowId: null },
                "Step needs a title."
            )
        );

        expect(withRule).toMatchObject({ kind: "validation", ruleId: "r-1" });
        expect(withoutRule).toMatchObject({ kind: "validation", ruleId: null });
    });
});

const review = (id: string) => {
    return {
        reviewId: id,
        model: "cms.article",
        targetId: `target-${id}`,
        targetRevisionId: `target-${id}#0001`,
        title: `Title ${id}`,
        stepPosition: 2,
        stepCount: 3,
        stepName: "Legal sign-off"
    };
};

describe("readBlockedDeleteData", () => {
    it("reads the count and the reviews", () => {
        const result = WorkflowSaveFailure.blockedDelete({
            count: 7,
            reviews: [review("r1"), review("r2")]
        });

        expect(result.count).toBe(7);
        expect(result.reviews).toEqual([review("r1"), review("r2")]);
    });

    it("falls back to the number of reviews when the count is missing", () => {
        expect(WorkflowSaveFailure.blockedDelete({ reviews: [review("r1")] }).count).toBe(1);
    });

    it("skips an entry that is not a review and survives garbage", () => {
        const result = WorkflowSaveFailure.blockedDelete({
            count: 2,
            reviews: [review("r1"), { reviewId: 5 }, null]
        });

        expect(result.reviews.map(item => item.reviewId)).toEqual(["r1"]);
        expect(WorkflowSaveFailure.blockedDelete(null)).toEqual({ count: 0, reviews: [] });
        expect(WorkflowSaveFailure.blockedDelete("x")).toEqual({ count: 0, reviews: [] });
    });
});

const warning = (text: string): StepWarningLine => {
    return { text, severity: "warning" };
};

const error = (text: string): StepWarningLine => {
    return { text, severity: "error" };
};

describe("omitShownError", () => {
    it("keeps every line when no error is shown", () => {
        const lines = [
            warning("Legal has no members."),
            error("Rule 1: Choose who this rule assigns to.")
        ];

        expect(WorkflowSaveFailure.omitShown(lines, null)).toEqual(lines);
    });

    it("drops the line that is identical to the shown error", () => {
        const lines = [
            error("Rule 1: Choose who this rule assigns to."),
            warning("Rule 2: The folder no longer exists.")
        ];
        const shown = { text: "Rule 1: Choose who this rule assigns to.", rulePrefix: "Rule 1: " };

        expect(WorkflowSaveFailure.omitShown(lines, shown)).toEqual([
            warning("Rule 2: The folder no longer exists.")
        ]);
    });

    it("drops the live error of the shown rule when it is worded differently", () => {
        const lines = [error("Rule 1: Ana Kovac is no longer in the reviewing teams.")];
        const shown = {
            text: "Rule 1: The target user is not a member of the step's teams.",
            rulePrefix: "Rule 1: "
        };

        expect(WorkflowSaveFailure.omitShown(lines, shown)).toEqual([]);
    });

    it("keeps a warning of the shown rule and the errors of other rules", () => {
        const lines = [
            warning("Rule 1: The folder no longer exists."),
            error("Rule 2: The assigned user was deleted."),
            error("Rule 10: The team was deleted.")
        ];
        const shown = { text: "Rule 1: Choose who this rule assigns to.", rulePrefix: "Rule 1: " };

        expect(WorkflowSaveFailure.omitShown(lines, shown)).toEqual(lines);
    });

    it("drops only an identical line for a strip that names no rule", () => {
        const lines = [
            error("Rule 1: Choose who this rule assigns to."),
            warning("Enter a title for this step.")
        ];
        const shown = { text: "Enter a title for this step.", rulePrefix: null };

        expect(WorkflowSaveFailure.omitShown(lines, shown)).toEqual([
            error("Rule 1: Choose who this rule assigns to.")
        ]);
    });

    it("keeps the order of the other lines and does not change the input", () => {
        const lines = [warning("A"), warning("B"), warning("A"), warning("C")];

        const result = WorkflowSaveFailure.omitShown(lines, { text: "A", rulePrefix: null });

        expect(result).toEqual([warning("B"), warning("C")]);
        expect(lines).toHaveLength(4);
    });
});

describe("duplicateBannerMessage", () => {
    it("words the CMS banner with the model and the other workflow", () => {
        expect(
            WorkflowSaveFailure.duplicateMessage({
                appKind: "cms",
                modelName: "Article",
                workflowName: "Article approval"
            })
        ).toBe(
            "Could not save the workflow — Article already has a workflow: “Article approval”. A model can have one workflow."
        );
    });

    it("words the Website Builder banner for pages", () => {
        expect(
            WorkflowSaveFailure.duplicateMessage({
                appKind: "wb",
                modelName: "Pages",
                workflowName: "Pages approval"
            })
        ).toBe(
            "Could not save the workflow — Pages already have a workflow: “Pages approval”. Pages can have one workflow."
        );
    });
});

const step = () => {
    return createRoutingStep([
        createStoredRule({ id: "r-a" }),
        createStoredRule({ id: "r-b" }),
        createStoredRule({ id: "r-c" })
    ]);
};

const failure = (overrides: Partial<ValidationFailure>): ValidationFailure => {
    return {
        kind: "validation",
        message: "Something is wrong.",
        stepId: "step-1",
        field: null,
        workflowId: null,
        ruleId: null,
        ...overrides
    };
};

describe("getRuleErrorsFromSave", () => {
    it("keeps the rule id and the field of a rule-level failure", () => {
        const errors = WorkflowSaveFailure.ruleErrors(
            failure({
                field: "config.assignment.rules.target",
                ruleId: "r-b",
                message: "The target user is not a member of the step's teams."
            }),
            step()
        );

        expect(errors).toEqual([
            {
                field: "config.assignment.rules.target",
                message: "The target user is not a member of the step's teams.",
                ruleId: "r-b"
            }
        ]);
    });

    it("converts the index of a schema failure to the id of the rule at that index and drops it from the field", () => {
        const errors = WorkflowSaveFailure.ruleErrors(
            failure({ field: "config.assignment.rules.2.target.id", message: "Required." }),
            step()
        );

        expect(errors).toEqual([
            { field: "config.assignment.rules.target.id", message: "Required.", ruleId: "r-c" }
        ]);
    });

    it("keeps the error on its rule when the rules are reordered later", () => {
        const [error] = WorkflowSaveFailure.ruleErrors(
            failure({ field: "config.assignment.rules.0.conditions.requesterUserId" }),
            step()
        );
        const reordered = ["r-c", "r-b", "r-a"];

        expect(error.ruleId).toBe("r-a");
        expect(reordered.indexOf(error.ruleId ?? "") + 1).toBe(3);
    });

    it("maps a schema failure of the rule itself", () => {
        const errors = WorkflowSaveFailure.ruleErrors(
            failure({ field: "config.assignment.rules.1", message: "Invalid rule." }),
            step()
        );

        expect(errors).toEqual([
            { field: "config.assignment.rules", message: "Invalid rule.", ruleId: "r-b" }
        ]);
    });

    it("leaves the rule id empty for an index no rule has, and for no step", () => {
        const outOfRange = WorkflowSaveFailure.ruleErrors(
            failure({ field: "config.assignment.rules.9.target.id" }),
            step()
        );
        const noStep = WorkflowSaveFailure.ruleErrors(
            failure({ field: "config.assignment.rules.0.target.id" }),
            null
        );

        expect(outOfRange[0].ruleId).toBeNull();
        expect(outOfRange[0].field).toBe("config.assignment.rules.target.id");
        expect(noStep[0].ruleId).toBeNull();
    });

    it("maps the stored index past an unreadable rule onto the readable rule", () => {
        const stored: unknown[] = ["not a rule", createStoredRule({ id: "r-a" })];
        const withUnread = createReviewStep({
            id: "step-1",
            config: {
                teams: ["team-1"],
                assignment: { strategy: "none", allowManualPick: false, rules: stored }
            }
        });

        const onReadable = WorkflowSaveFailure.ruleErrors(
            failure({ field: "config.assignment.rules.1.target.id" }),
            withUnread
        );
        const onUnreadable = WorkflowSaveFailure.ruleErrors(
            failure({ field: "config.assignment.rules.0" }),
            withUnread
        );

        expect(onReadable).toEqual([
            {
                field: "config.assignment.rules.target.id",
                message: "Something is wrong.",
                ruleId: "r-a"
            }
        ]);
        expect(onUnreadable).toEqual([
            { field: "config.assignment.rules", message: "Something is wrong.", ruleId: null }
        ]);
    });

    it("passes every other field through with a null rule id", () => {
        const title = WorkflowSaveFailure.ruleErrors(failure({ field: "title" }), step());
        const none = WorkflowSaveFailure.ruleErrors(failure({ field: null }), step());
        const strategy = WorkflowSaveFailure.ruleErrors(
            failure({ field: "config.assignment.strategy" }),
            step()
        );

        expect(title).toEqual([{ field: "title", message: "Something is wrong.", ruleId: null }]);
        expect(none).toEqual([{ field: "", message: "Something is wrong.", ruleId: null }]);
        expect(strategy[0].ruleId).toBeNull();
    });
});

describe("getStepErrorTab", () => {
    const error = (field: string) => {
        return { field, message: "Wrong.", ruleId: null };
    };

    it("sends rule and assignment fields to the Assignment tab", () => {
        expect(EditorStepDraft.errorTab([error("config.assignment.rules.target")])).toBe(
            "assignment"
        );
        expect(EditorStepDraft.errorTab([error("config.assignment.strategy")])).toBe("assignment");
        expect(EditorStepDraft.errorTab([error("config.assignment.allowManualPick")])).toBe(
            "assignment"
        );
    });

    it("sends the other fields that have a form field to the General tab", () => {
        for (const field of [
            "title",
            "color",
            "notifications",
            "config.teams",
            "config.teams.0",
            "config.automationId",
            "config.settings.url",
            "config.instructions",
            "config.model",
            "config.tools"
        ]) {
            expect(EditorStepDraft.errorTab([error(field)])).toBe("general");
        }
    });

    it("names no tab for an error shown at the top and for no error", () => {
        expect(EditorStepDraft.errorTab([error("")])).toBeNull();
        expect(EditorStepDraft.errorTab([error("id")])).toBeNull();
        expect(EditorStepDraft.errorTab([error("config.settings")])).toBeNull();
        expect(EditorStepDraft.errorTab([error("config.assignment")])).toBeNull();
        expect(EditorStepDraft.errorTab([error("config.assignment.somethingElse")])).toBeNull();
        expect(EditorStepDraft.errorTab([])).toBeNull();
    });

    it("takes the tab of the first error that has one", () => {
        expect(EditorStepDraft.errorTab([error(""), error("config.assignment.rules.target")])).toBe(
            "assignment"
        );
        expect(
            EditorStepDraft.errorTab([error("title"), error("config.assignment.rules.target")])
        ).toBe("general");
    });
});

describe("getRuleErrorField", () => {
    it("names the rule field of a normalised path", () => {
        expect(RuleIssues.errorField("config.assignment.rules.target")).toBe("target");
        expect(RuleIssues.errorField("config.assignment.rules.target.id")).toBe("target");
        expect(RuleIssues.errorField("config.assignment.rules.target.type")).toBe("target");
        expect(RuleIssues.errorField("config.assignment.rules.conditions.requesterUserId")).toBe(
            "requesterUser"
        );
        expect(RuleIssues.errorField("config.assignment.rules.conditions.requesterTeamId")).toBe(
            "requesterTeam"
        );
        expect(RuleIssues.errorField("config.assignment.rules.conditions.folder")).toBe("folder");
        expect(RuleIssues.errorField("config.assignment.rules.conditions.folder.id")).toBe(
            "folder"
        );
        expect(
            RuleIssues.errorField("config.assignment.rules.conditions.folder.includeDescendants")
        ).toBe("folder");
    });

    it("is null for the card itself and for paths it does not know", () => {
        expect(RuleIssues.errorField("config.assignment.rules")).toBeNull();
        expect(RuleIssues.errorField("config.assignment.rules.id")).toBeNull();
        expect(RuleIssues.errorField("config.assignment.rules.conditions.modelId")).toBeNull();
        expect(RuleIssues.errorField("title")).toBeNull();
    });
});

describe("getStepRuleIds", () => {
    it("lists the stored rule ids in order, one entry per rule", () => {
        expect(RoutingRuleList.ruleIds(step())).toEqual(["r-a", "r-b", "r-c"]);
    });

    it("keeps the positions of rules without an id and is empty for other steps", () => {
        const odd = createRoutingStep([createStoredRule({ id: "r-a" }), { target: null }]);

        expect(RoutingRuleList.ruleIds(odd)).toEqual(["r-a", ""]);
        expect(RoutingRuleList.ruleIds(createAiStep())).toEqual([]);
    });
});
