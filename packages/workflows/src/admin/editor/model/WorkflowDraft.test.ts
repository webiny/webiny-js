// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createAiStep } from "~/admin/editor/testing/draftFixtures.js";
import { createAutomationStep } from "~/admin/editor/testing/draftFixtures.js";
import { createReviewStep } from "~/admin/editor/testing/draftFixtures.js";
import { createEditorWorkflow } from "~/admin/editor/testing/editorFixtures.js";
import { WorkflowDraft } from "./WorkflowDraft.js";
import { createWebhookAutomation } from "~/admin/editor/testing/draftFixtures.js";
import { createAssignmentValue } from "~/admin/editor/testing/ruleFixtures.js";
import { createReferenceLabel } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleReferences } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleValue } from "~/admin/editor/testing/ruleFixtures.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import { StepAssignment } from "./assignment/StepAssignment.js";
import type { RuleValue } from "./assignment/RuleValue.js";
import { RuleReferences } from "./rules/RuleReferences.js";
import { EditorStepDraft } from "./EditorStepDraft.js";
import type { ValidateWorkflowDraftParams } from "./WorkflowDraft.js";

const loaded = (): WorkflowDraft => {
    const draft = new WorkflowDraft();
    const workflow = createEditorWorkflow({
        steps: [createReviewStep(), createAutomationStep(), createAiStep()]
    });
    draft.reset(workflow);
    return draft;
};

describe("WorkflowDraft: lifecycle", () => {
    it("starts closed and clean", () => {
        const draft = new WorkflowDraft();

        expect(draft.isOpen).toBe(false);
        expect(draft.isDirty).toBe(false);
        expect(draft.isNew).toBe(false);
        expect(draft.steps).toEqual([]);
        expect(draft.savedOn).toBeNull();
    });

    it("loads a workflow clean and keeps the loaded savedOn string unchanged (Review Focus 1)", () => {
        const draft = new WorkflowDraft();

        draft.reset(createEditorWorkflow({ savedOn: "2026-10-02T10:30:00.123Z" }));

        expect(draft.isOpen).toBe(true);
        expect(draft.isNew).toBe(false);
        expect(draft.isDirty).toBe(false);
        expect(draft.id).toBe("workflow-1");
        expect(draft.name).toBe("Article review");
        expect(draft.models).toEqual(["cms.article"]);
        expect(draft.savedOn).toBe("2026-10-02T10:30:00.123Z");
    });

    it("opens a new draft that is dirty from the start with no savedOn (R276)", () => {
        const draft = new WorkflowDraft();

        draft.startNew({ id: "workflow-new", name: "Article review", models: ["cms.article"] });

        expect(draft.isOpen).toBe(true);
        expect(draft.isNew).toBe(true);
        expect(draft.isDirty).toBe(true);
        expect(draft.savedOn).toBeNull();
        expect(draft.steps).toEqual([]);
        expect(draft.id).toBe("workflow-new");
    });

    it("closes with reset(null): empty, clean, nothing open", () => {
        const draft = loaded();
        draft.setName("Changed");

        draft.reset(null);

        expect(draft.isOpen).toBe(false);
        expect(draft.isDirty).toBe(false);
        expect(draft.name).toBe("");
        expect(draft.steps).toEqual([]);
        expect(draft.savedOn).toBeNull();
    });

    it("keeps the content but drops the baseline on detachBaseline (Save as new)", () => {
        const draft = loaded();

        draft.detachBaseline();

        expect(draft.isNew).toBe(true);
        expect(draft.isDirty).toBe(true);
        expect(draft.savedOn).toBeNull();
        expect(draft.id).toBe("workflow-1");
        expect(draft.steps).toHaveLength(3);
    });

    it("copies the loaded steps, so editing the draft never changes the loaded workflow", () => {
        const draft = new WorkflowDraft();
        const workflow = createEditorWorkflow({ steps: [createReviewStep()] });
        draft.reset(workflow);

        draft.updateStep("step-1", { title: "Changed" });

        expect(workflow.steps[0].title).toBe("Legal sign-off");
    });
});

describe("WorkflowDraft: dirty tracking", () => {
    it("is dirty after a rename and clean again when the name is set back", () => {
        const draft = loaded();

        draft.setName("Changed");
        expect(draft.isDirty).toBe(true);

        draft.setName("Article review");
        expect(draft.isDirty).toBe(false);
    });

    it("is dirty after a step edit and clean again when the value is set back", () => {
        const draft = loaded();

        draft.updateStep("step-1", { title: "Changed" });
        expect(draft.isDirty).toBe(true);

        draft.updateStep("step-1", { title: "Legal sign-off" });
        expect(draft.isDirty).toBe(false);
    });

    it("is not dirty when a config is replaced by an equal one with another key order", () => {
        const draft = loaded();

        draft.updateStep("step-2", {
            config: { settings: { url: "https://example.com/hook" }, automationId: "send-webhook" }
        });

        expect(draft.isDirty).toBe(false);
    });

    it("is dirty after add, remove and move", () => {
        const added = loaded();
        added.addStep(0, createReviewStep({ id: "step-9" }));
        expect(added.isDirty).toBe(true);

        const removed = loaded();
        removed.removeStep("step-1");
        expect(removed.isDirty).toBe(true);

        const moved = loaded();
        moved.moveStep(0, 1);
        expect(moved.isDirty).toBe(true);
    });

    it("is clean again when a moved step is moved back", () => {
        const draft = loaded();

        draft.moveStep(0, 2);
        draft.moveStep(2, 0);

        expect(draft.isDirty).toBe(false);
    });
});

describe("WorkflowDraft: step operations", () => {
    it("inserts a step at the index and clamps an index out of range", () => {
        const draft = loaded();

        draft.addStep(1, createReviewStep({ id: "inserted" }));
        draft.addStep(99, createReviewStep({ id: "last" }));
        draft.addStep(-5, createReviewStep({ id: "first" }));

        expect(draft.steps.map(step => step.id)).toEqual([
            "first",
            "step-1",
            "inserted",
            "step-2",
            "step-3",
            "last"
        ]);
    });

    it("updates a step by id and never changes its id or type (D91)", () => {
        const draft = loaded();

        draft.updateStep("step-2", { title: "Renamed", color: "#3B6FD4", description: "About" });

        const step = draft.steps[1];
        expect(step.title).toBe("Renamed");
        expect(step.color).toBe("#3B6FD4");
        expect(step.description).toBe("About");
        expect(step.id).toBe("step-2");
        expect(step.type).toBe("automation");
    });

    it("ignores an update for an unknown step", () => {
        const draft = loaded();

        draft.updateStep("missing", { title: "Nope" });

        expect(draft.isDirty).toBe(false);
    });

    it("moves a step to another position", () => {
        const draft = loaded();

        draft.moveStep(0, 2);

        expect(draft.steps.map(step => step.id)).toEqual(["step-2", "step-3", "step-1"]);
    });

    it("ignores a move that is equal or out of range", () => {
        const draft = loaded();

        draft.moveStep(1, 1);
        draft.moveStep(-1, 0);
        draft.moveStep(0, 3);
        draft.moveStep(5, 0);

        expect(draft.steps.map(step => step.id)).toEqual(["step-1", "step-2", "step-3"]);
        expect(draft.isDirty).toBe(false);
    });

    it("removes a step by id", () => {
        const draft = loaded();

        draft.removeStep("step-2");

        expect(draft.steps.map(step => step.id)).toEqual(["step-1", "step-3"]);
    });

    it("finds the baseline step by id, null for an added step", () => {
        const draft = loaded();
        draft.updateStep("step-1", { title: "Changed" });
        draft.addStep(0, createReviewStep({ id: "added" }));

        expect(draft.getBaselineStep("step-1")?.title).toBe("Legal sign-off");
        expect(draft.getBaselineStep("added")).toBeNull();
    });

    it("has no baseline step for a new draft", () => {
        const draft = new WorkflowDraft();
        draft.startNew({ id: "workflow-new", name: "New", models: ["cms.article"] });
        draft.addStep(0, createReviewStep());

        expect(draft.getBaselineStep("step-1")).toBeNull();
    });
});

describe("WorkflowDraft.toInput", () => {
    it("emits the id, name, models and the steps as server input", () => {
        const draft = loaded();

        const input = draft.toInput();

        expect(input.id).toBe("workflow-1");
        expect(input.name).toBe("Article review");
        expect(input.models).toEqual(["cms.article"]);
        expect(input.steps.map(step => step.id)).toEqual(["step-1", "step-2", "step-3"]);
        expect(input.steps[0].notifications).toEqual([{ id: "e-mail" }]);
    });

    it("emits a new draft with no steps as an empty step list", () => {
        const draft = new WorkflowDraft();
        draft.startNew({ id: "workflow-new", name: "Article review", models: ["cms.article"] });

        expect(draft.toInput().steps).toEqual([]);
    });
});

const params = (
    overrides: Partial<ValidateWorkflowDraftParams> = {}
): ValidateWorkflowDraftParams => {
    return {
        name: "Article review",
        steps: [createReviewStep()],
        automations: [createWebhookAutomation()],
        aiEditable: true,
        references: RuleReferences.empty(),
        reviewAvailable: true,
        baselineSteps: [],
        ...overrides
    };
};

describe("validateWorkflowDraft: the workflow", () => {
    it("is clean for a valid workflow", () => {
        expect(WorkflowDraft.validate(params())).toEqual({
            name: null,
            steps: null,
            stepErrors: []
        });
    });

    it("needs a name", () => {
        expect(WorkflowDraft.validate(params({ name: "" })).name).toBe("Enter a workflow name.");
        expect(WorkflowDraft.validate(params({ name: "   " })).name).toBe("Enter a workflow name.");
    });

    it("needs at least one step", () => {
        const errors = WorkflowDraft.validate(params({ steps: [] }));

        expect(errors.steps).toBe("Add at least one step.");
        expect(errors.stepErrors).toEqual([]);
    });
});

describe("validateWorkflowDraft: every step", () => {
    it("needs a title", () => {
        const errors = WorkflowDraft.validate(
            params({ steps: [createReviewStep({ title: " " })] })
        );

        expect(errors.stepErrors).toEqual([
            {
                stepId: "step-1",
                errors: [{ field: "title", message: "Enter a title for this step.", ruleId: null }]
            }
        ]);
    });

    it("refuses an invalid custom hex colour and accepts presets and a valid hex", () => {
        const invalid = WorkflowDraft.validate(
            params({ steps: [createReviewStep({ color: "#3B6F" })] })
        );
        const hex = WorkflowDraft.validate(
            params({ steps: [createReviewStep({ color: "#3B6FD4" })] })
        );
        const preset = WorkflowDraft.validate(params());
        const empty = WorkflowDraft.validate(params({ steps: [createReviewStep({ color: "" })] }));

        expect(invalid.stepErrors[0].errors).toEqual([
            { field: "color", message: "Enter a hex colour, e.g. #3B6FD4.", ruleId: null }
        ]);
        expect(hex.stepErrors).toEqual([]);
        expect(preset.stepErrors).toEqual([]);
        expect(empty.stepErrors).toEqual([]);
    });

    it("keeps a loaded colour that is not #RRGGBB and flags it once changed to an invalid hex", () => {
        const loaded = createReviewStep({ color: "#fff" });
        const unchanged = WorkflowDraft.validate(
            params({ steps: [loaded], baselineSteps: [loaded] })
        );
        const changed = WorkflowDraft.validate(
            params({ steps: [createReviewStep({ color: "#12" })], baselineSteps: [loaded] })
        );

        expect(unchanged.stepErrors).toEqual([]);
        expect(changed.stepErrors[0].errors).toEqual([
            { field: "color", message: "Enter a hex colour, e.g. #3B6FD4.", ruleId: null }
        ]);
    });

    it("lists the steps with errors in step order and skips the clean ones", () => {
        const errors = WorkflowDraft.validate(
            params({
                steps: [
                    createReviewStep({ id: "a", title: "" }),
                    createReviewStep({ id: "b" }),
                    createReviewStep({ id: "c", title: "" })
                ]
            })
        );

        expect(errors.stepErrors.map(entry => entry.stepId)).toEqual(["a", "c"]);
    });
});

describe("validateWorkflowDraft: People step", () => {
    it("needs at least one reviewing team", () => {
        const step = createReviewStep({ config: { teams: [], assignment: null } });

        const errors = WorkflowDraft.validate(params({ steps: [step] }));

        expect(errors.stepErrors[0].errors).toEqual([
            { field: "config.teams", message: "Choose at least one reviewing team.", ruleId: null }
        ]);
    });
});

describe("validateWorkflowDraft: Automation step", () => {
    it("names a required setting that is empty, with the property's title", () => {
        const step = createAutomationStep({
            config: { automationId: "send-webhook", settings: { url: "" } }
        });

        const errors = WorkflowDraft.validate(params({ steps: [step] }));

        expect(errors.stepErrors[0].errors).toEqual([
            { field: "config.settings.url", message: "URL is required.", ruleId: null }
        ]);
    });

    it("names a required setting that is missing", () => {
        const step = createAutomationStep({
            config: { automationId: "send-webhook", settings: {} }
        });

        const errors = WorkflowDraft.validate(params({ steps: [step] }));

        expect(errors.stepErrors[0].errors).toEqual([
            { field: "config.settings.url", message: "URL is required.", ruleId: null }
        ]);
    });

    it("falls back to the property key when the property has no title", () => {
        const automation = createWebhookAutomation({
            settingsSchema: {
                type: "object",
                properties: { endpoint: { type: "string" } },
                required: ["endpoint"]
            }
        });
        const step = createAutomationStep({
            config: { automationId: "send-webhook", settings: {} }
        });

        const errors = WorkflowDraft.validate(params({ steps: [step], automations: [automation] }));

        expect(errors.stepErrors[0].errors).toEqual([
            { field: "config.settings.endpoint", message: "endpoint is required.", ruleId: null }
        ]);
    });

    it("does not call a setting with a default required", () => {
        const automation = createWebhookAutomation({
            settingsSchema: {
                type: "object",
                properties: { retries: { type: "number", title: "Retries", default: 3 } },
                required: ["retries"]
            }
        });
        const step = createAutomationStep({
            config: { automationId: "send-webhook", settings: {} }
        });

        const errors = WorkflowDraft.validate(params({ steps: [step], automations: [automation] }));

        expect(errors.stepErrors).toEqual([]);
    });

    it("reports another settings issue on its own path with the validator's message", () => {
        const step = createAutomationStep({
            config: {
                automationId: "send-webhook",
                settings: { url: "https://example.com/hook", timeout: 0 }
            }
        });

        const errors = WorkflowDraft.validate(params({ steps: [step] }));

        expect(errors.stepErrors).toHaveLength(1);
        const [issue] = errors.stepErrors[0].errors;
        expect(issue.field).toBe("config.settings.timeout");
        expect(issue.message).not.toBe("");
    });

    it("accepts valid settings", () => {
        const errors = WorkflowDraft.validate(params({ steps: [createAutomationStep()] }));

        expect(errors.stepErrors).toEqual([]);
    });

    it("skips an automation that is not listed and one without a settings schema", () => {
        const missing = createAutomationStep({
            config: { automationId: "gone", settings: {} }
        });
        const noSchema = createAutomationStep({
            id: "step-4",
            config: { automationId: "plain", settings: {} }
        });
        const plain = createWebhookAutomation({ id: "plain", settingsSchema: null });

        const errors = WorkflowDraft.validate(
            params({ steps: [missing, noSchema], automations: [plain] })
        );

        expect(errors.stepErrors).toEqual([]);
    });
});

describe("validateWorkflowDraft: AI step", () => {
    it("needs instructions and a model (QBZ-89)", () => {
        const step = createAiStep({ config: { instructions: " ", model: "", tools: [] } });

        const errors = WorkflowDraft.validate(params({ steps: [step] }));

        expect(errors.stepErrors[0].errors).toEqual([
            {
                field: "config.instructions",
                message: "Enter instructions for the AI.",
                ruleId: null
            },
            { field: "config.model", message: "Choose an AI model.", ruleId: null }
        ]);
    });

    it("never blocks Save while the AI editor does not exist (QBZ-47)", () => {
        const step = createAiStep({ config: { instructions: "", model: "", tools: [] } });

        const errors = WorkflowDraft.validate(params({ steps: [step], aiEditable: false }));

        expect(errors.stepErrors).toEqual([]);
    });
});

describe("validateWorkflowDraft: unknown types", () => {
    it("checks only the common fields", () => {
        const step = createReviewStep({ type: "custom", config: { anything: true } });

        expect(WorkflowDraft.validate(params({ steps: [step] })).stepErrors).toEqual([]);
    });
});

const RULE_TARGET_FIELD = "config.assignment.rules.target";

const references = createRuleReferences({
    users: [
        createReferenceLabel({ id: "user-in", label: "Ivan Horvat" }),
        createReferenceLabel({ id: "user-out", label: "Maja Kos" }),
        createReferenceLabel({ id: "user-gone", label: "Deleted user", state: "deleted" })
    ],
    teams: [
        createReferenceLabel({ id: "team-1", label: "Editors" }),
        createReferenceLabel({ id: "team-2", label: "Marketing" }),
        createReferenceLabel({ id: "team-gone", label: "Deleted team", state: "deleted" })
    ],
    folders: [
        createReferenceLabel({ id: "f9", label: "Restricted folder", state: "restricted" }),
        createReferenceLabel({ id: "fx", label: "Deleted folder", state: "deleted" })
    ],
    userTeamIds: { "user-in": ["team-1"], "user-out": ["team-7"] }
});

const stepWithRules = (rules: RuleValue[], teams: string[] = ["team-1"]): EditorStep => {
    const assignment = StepAssignment.toConfig(createAssignmentValue({ rules }));

    return createReviewStep({ config: { teams, assignment } });
};

describe("validateWorkflowDraft: People rules (R299, R304)", () => {
    it("blocks a rule without a target and names the rule", () => {
        const step = stepWithRules([createRuleValue({ id: "a", target: null })]);

        const errors = WorkflowDraft.validate(params({ steps: [step], references }));

        expect(errors.stepErrors).toEqual([
            {
                stepId: "step-1",
                errors: [
                    {
                        field: RULE_TARGET_FIELD,
                        message: "Choose who this rule assigns to.",
                        ruleId: "a"
                    }
                ]
            }
        ]);
    });

    it("blocks a user target outside the reviewing teams", () => {
        const rule = createRuleValue({ id: "a", target: { type: "user", id: "user-out" } });

        const errors = WorkflowDraft.validate(
            params({ steps: [stepWithRules([rule])], references })
        );

        expect(errors.stepErrors[0].errors).toEqual([
            {
                field: RULE_TARGET_FIELD,
                message: "Maja Kos is no longer in the reviewing teams.",
                ruleId: "a"
            }
        ]);
    });

    it("blocks a team target outside the reviewing teams", () => {
        const rule = createRuleValue({ id: "a", target: { type: "team", id: "team-2" } });

        const errors = WorkflowDraft.validate(
            params({ steps: [stepWithRules([rule])], references })
        );

        expect(errors.stepErrors[0].errors).toEqual([
            {
                field: RULE_TARGET_FIELD,
                message: "Marketing is not a reviewing team.",
                ruleId: "a"
            }
        ]);
    });

    it("blocks a deleted user target and a deleted team target", () => {
        const rules = [
            createRuleValue({ id: "a", target: { type: "user", id: "user-gone" } }),
            createRuleValue({ id: "b", target: { type: "team", id: "team-gone" } })
        ];

        const errors = WorkflowDraft.validate(
            params({ steps: [stepWithRules(rules)], references })
        );

        expect(errors.stepErrors[0].errors).toEqual([
            {
                field: RULE_TARGET_FIELD,
                message: "The assigned user was deleted.",
                ruleId: "a"
            },
            { field: RULE_TARGET_FIELD, message: "The team was deleted.", ruleId: "b" }
        ]);
    });

    it("lists the missing teams error before the rule errors", () => {
        const rule = createRuleValue({ id: "a", target: null });

        const errors = WorkflowDraft.validate(
            params({ steps: [stepWithRules([rule], [])], references })
        );

        expect(errors.stepErrors[0].errors.map(error => error.field)).toEqual([
            "config.teams",
            RULE_TARGET_FIELD
        ]);
        expect(errors.stepErrors[0].errors[0].ruleId).toBeNull();
    });

    it("does not block Save on warnings: a deleted folder, a deleted requester team, a restricted folder and a deleted requester user", () => {
        const rules = [
            createRuleValue({
                id: "a",
                folder: { id: "fx", type: "cms:article", includeDescendants: true }
            }),
            createRuleValue({ id: "b", requesterTeamId: "team-gone" }),
            createRuleValue({
                id: "c",
                folder: { id: "f9", type: "cms:article", includeDescendants: false }
            }),
            createRuleValue({ id: "d", requesterUserId: "user-gone" })
        ];

        const errors = WorkflowDraft.validate(
            params({ steps: [stepWithRules(rules)], references })
        );

        expect(errors.stepErrors).toEqual([]);
    });

    it("does not block a valid rule list", () => {
        const rules = [
            createRuleValue({ id: "a", target: { type: "user", id: "user-in" } }),
            createRuleValue({ id: "b", target: { type: "team", id: "team-1" } })
        ];

        const errors = WorkflowDraft.validate(
            params({ steps: [stepWithRules(rules)], references })
        );

        expect(errors.stepErrors).toEqual([]);
    });

    it("does not block on a reference that is not resolved", () => {
        const rule = createRuleValue({ id: "a", target: { type: "user", id: "user-unknown" } });

        const errors = WorkflowDraft.validate(
            params({ steps: [stepWithRules([rule])], references: RuleReferences.empty() })
        );

        expect(errors.stepErrors).toEqual([]);
    });
});

describe("validateWorkflowDraft: teams off (R290, R304, Review Focus 5)", () => {
    const staleRules = [
        createRuleValue({
            id: "a",
            folder: { id: "fx", type: "cms:article", includeDescendants: true },
            target: { type: "user", id: "user-gone" }
        }),
        createRuleValue({ id: "b", target: { type: "team", id: "team-gone" } }),
        createRuleValue({ id: "c", target: null })
    ];

    it("never blocks Save for a People step while the review type is unavailable", () => {
        const errors = WorkflowDraft.validate(
            params({
                steps: [stepWithRules(staleRules), stepWithRules([], [])],
                references,
                reviewAvailable: false
            })
        );

        expect(errors).toEqual({ name: null, steps: null, stepErrors: [] });
    });

    it("saves a People step with a user target, a team target and a deleted folder unchanged", () => {
        const stored = createReviewStep({
            config: {
                teams: ["team-1"],
                assignment: {
                    strategy: "roundRobin",
                    allowManualPick: true,
                    rules: [
                        {
                            id: "r1",
                            conditions: {
                                folder: { id: "fx", type: "cms:article", includeDescendants: true }
                            },
                            target: { type: "user", id: "user-9" }
                        },
                        { id: "r2", conditions: {}, target: { type: "team", id: "team-9" } }
                    ]
                }
            }
        });
        const draft = new WorkflowDraft();
        draft.reset(createEditorWorkflow({ steps: [stored] }));

        const errors = WorkflowDraft.validate(
            params({ steps: draft.steps, references, reviewAvailable: false })
        );

        expect(errors.stepErrors).toEqual([]);
        expect(draft.toInput().steps[0]).toEqual(EditorStepDraft.toInput(stored));
        expect(draft.toInput().steps[0].config).toEqual(stored.config);
    });

    it("keeps the shared checks and the other step types working", () => {
        const errors = WorkflowDraft.validate(
            params({
                steps: [
                    createReviewStep({ title: " " }),
                    createAutomationStep({
                        config: { automationId: "send-webhook", settings: {} }
                    }),
                    createAiStep({
                        config: { instructions: "", model: "openai/gpt-4o", tools: [] }
                    })
                ],
                references,
                reviewAvailable: false
            })
        );

        expect(errors.stepErrors.map(entry => entry.stepId)).toEqual([
            "step-1",
            "step-2",
            "step-3"
        ]);
        expect(errors.stepErrors[0].errors.map(error => error.field)).toEqual(["title"]);
        expect(errors.stepErrors[1].errors.map(error => error.field)).toEqual([
            "config.settings.url"
        ]);
        expect(errors.stepErrors[2].errors.map(error => error.field)).toEqual([
            "config.instructions"
        ]);
    });
});

describe("isEqualJson", () => {
    it("compares primitives", () => {
        expect(WorkflowDraft.isEqualJson(1, 1)).toBe(true);
        expect(WorkflowDraft.isEqualJson("a", "a")).toBe(true);
        expect(WorkflowDraft.isEqualJson(null, null)).toBe(true);
        expect(WorkflowDraft.isEqualJson(1, "1")).toBe(false);
        expect(WorkflowDraft.isEqualJson(null, undefined)).toBe(false);
    });

    it("ignores the key order of objects", () => {
        expect(
            WorkflowDraft.isEqualJson({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 })
        ).toBe(true);
    });

    it("compares arrays by position", () => {
        expect(WorkflowDraft.isEqualJson([1, 2, 3], [1, 2, 3])).toBe(true);
        expect(WorkflowDraft.isEqualJson([1, 2, 3], [3, 2, 1])).toBe(false);
        expect(WorkflowDraft.isEqualJson([1], [1, 2])).toBe(false);
    });

    it("sees a different key set, a different value and an array against an object", () => {
        expect(WorkflowDraft.isEqualJson({ a: 1 }, { a: 1, b: 2 })).toBe(false);
        expect(WorkflowDraft.isEqualJson({ a: 1 }, { a: 2 })).toBe(false);
        expect(WorkflowDraft.isEqualJson({ a: undefined }, {})).toBe(false);
        expect(WorkflowDraft.isEqualJson([], {})).toBe(false);
        expect(WorkflowDraft.isEqualJson({}, [])).toBe(false);
    });

    it("compares nested structures", () => {
        const left = { teams: ["a", "b"], assignment: { rules: [{ id: "r1" }] } };
        const right = { assignment: { rules: [{ id: "r1" }] }, teams: ["a", "b"] };

        expect(WorkflowDraft.isEqualJson(left, right)).toBe(true);
    });
});
