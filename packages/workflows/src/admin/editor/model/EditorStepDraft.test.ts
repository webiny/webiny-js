// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createAiStep } from "~/admin/editor/testing/draftFixtures.js";
import { createAutomationStep } from "~/admin/editor/testing/draftFixtures.js";
import { createReviewStep } from "~/admin/editor/testing/draftFixtures.js";
import { createEditorStep } from "~/admin/editor/testing/editorFixtures.js";
import { EditorStepDraft } from "./EditorStepDraft.js";
import { createAiModel } from "~/admin/editor/testing/editorFixtures.js";
import { createAiTool } from "~/admin/editor/testing/editorFixtures.js";
import { createWebhookAutomation } from "~/admin/editor/testing/draftFixtures.js";
import { createWorkflowTeamSummary } from "~/admin/editor/testing/editorFixtures.js";
import { createAssignmentValue } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleValue } from "~/admin/editor/testing/ruleFixtures.js";
import { StepAssignment } from "./assignment/StepAssignment.js";
import { RuleReferences } from "./rules/RuleReferences.js";
import type { StepContext } from "./StepContext.js";
import { createReferenceLabel } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleReferences } from "~/admin/editor/testing/ruleFixtures.js";
import type { RuleValue } from "./assignment/RuleValue.js";
import type { StepWarningLine } from "./StepWarningLine.js";
import { TEAMS_OFF_STEP_MESSAGE } from "./teamsOffMessage.js";
import { createAutomationDefinition } from "~/admin/editor/testing/editorFixtures.js";
import { createNotificationTransport } from "~/admin/editor/testing/editorFixtures.js";

describe("toStepInput: common keys", () => {
    it("maps notification ids to objects and keeps ids no transport lists (D151)", () => {
        const input = EditorStepDraft.toInput(
            createReviewStep({ notificationIds: ["e-mail", "retired-channel"] })
        );

        expect(input.notifications).toEqual([{ id: "e-mail" }, { id: "retired-channel" }]);
    });

    it("carries id, title, colour, description and type", () => {
        const input = EditorStepDraft.toInput(
            createReviewStep({ id: "s", title: "T", color: "#3B6FD4", description: "D" })
        );

        expect(input).toMatchObject({
            id: "s",
            title: "T",
            color: "#3B6FD4",
            description: "D",
            type: "review"
        });
    });
});

describe("toStepInput: review config (R270)", () => {
    it("emits exactly teams and assignment", () => {
        const input = EditorStepDraft.toInput(createReviewStep());

        expect(input.config).toEqual({
            teams: ["team-1"],
            assignment: { strategy: "none", allowManualPick: false, rules: [] }
        });
    });

    it("carries a stored assignment unchanged, with its rules", () => {
        const assignment = {
            strategy: "roundRobin",
            allowManualPick: true,
            rules: [
                {
                    id: "rule-1",
                    conditions: { requesterTeamId: "team-2" },
                    target: { type: "team", id: "team-1" }
                }
            ]
        };

        const input = EditorStepDraft.toInput(
            createReviewStep({ config: { teams: ["team-1"], assignment } })
        );

        expect(input.config).toEqual({ teams: ["team-1"], assignment });
    });

    it("emits the review defaults for a step that has no assignment", () => {
        const input = EditorStepDraft.toInput(
            createReviewStep({ config: { teams: ["team-1", "team-2"] } })
        );

        expect(input.config).toEqual({
            teams: ["team-1", "team-2"],
            assignment: { strategy: "none", allowManualPick: false, rules: [] }
        });
    });

    it("drops editor-only keys from the stored config", () => {
        const input = EditorStepDraft.toInput(
            createReviewStep({
                config: { teams: ["team-1"], assignment: null, _templateId: "review", extra: 1 }
            })
        );

        expect(Object.keys(input.config as object).sort()).toEqual(["assignment", "teams"]);
    });
});

describe("toStepInput: automation config", () => {
    it("emits exactly automationId and settings", () => {
        const input = EditorStepDraft.toInput(createAutomationStep());

        expect(input.config).toEqual({
            automationId: "send-webhook",
            settings: { url: "https://example.com/hook" }
        });
    });

    it("defaults settings to an empty object", () => {
        const input = EditorStepDraft.toInput(
            createAutomationStep({ config: { automationId: "send-webhook" } })
        );

        expect(input.config).toEqual({ automationId: "send-webhook", settings: {} });
    });
});

describe("toStepInput: AI config", () => {
    it("emits exactly instructions, model and tools", () => {
        const input = EditorStepDraft.toInput(createAiStep());

        expect(input.config).toEqual({
            instructions: "Check the tone of voice.",
            model: "openai/gpt-4o",
            tools: ["readContent"]
        });
    });

    it("keeps tool names no tool lists and defaults tools to an empty list", () => {
        const kept = EditorStepDraft.toInput(
            createAiStep({ config: { instructions: "i", model: "m", tools: ["gone-tool"] } })
        );
        const defaulted = EditorStepDraft.toInput(
            createAiStep({ config: { instructions: "i", model: "m" } })
        );

        expect((kept.config as { tools: string[] }).tools).toEqual(["gone-tool"]);
        expect((defaulted.config as { tools: string[] }).tools).toEqual([]);
    });
});

describe("toStepInput: unknown type", () => {
    it("keeps the stored config untouched", () => {
        const config = { anything: { nested: [1, 2, 3] } };

        const input = EditorStepDraft.toInput(createEditorStep({ type: "custom", config }));

        expect(input.type).toBe("custom");
        expect(input.config).toBe(config);
    });
});

describe("getStepSummary", () => {
    const context = (overrides: Partial<StepContext> = {}): StepContext => {
        return {
            teams: [
                createWorkflowTeamSummary({ id: "team-1", name: "Legal" }),
                createWorkflowTeamSummary({ id: "team-2", name: "Editors" })
            ],
            automations: [createWebhookAutomation()],
            automationsLoaded: true,
            aiModels: [createAiModel()],
            aiTools: [],
            aiEditable: true,
            baselineStep: null,
            references: RuleReferences.empty(),
            reviewAvailable: true,
            ...overrides
        };
    };

    describe("getStepSummary: People", () => {
        it("joins the team names with + and names the strategy", () => {
            const step = createReviewStep({
                config: { teams: ["team-2", "team-1"], assignment: null }
            });

            expect(EditorStepDraft.summary(step, context())).toBe("Editors + Legal · Team pool");
        });

        it("names a team that is not known as Unknown item", () => {
            const step = createReviewStep({
                config: { teams: ["team-1", "gone"], assignment: null }
            });

            expect(EditorStepDraft.summary(step, context())).toBe(
                "Legal + Unknown item · Team pool"
            );
        });

        it("is empty without a team", () => {
            const step = createReviewStep({ config: { teams: [], assignment: null } });

            expect(EditorStepDraft.summary(step, context())).toBe("");
        });

        it("names each strategy", () => {
            const summary = (strategy: "none" | "roundRobin" | "leastLoaded"): string => {
                const assignment = StepAssignment.toConfig(createAssignmentValue({ strategy }));
                const step = createReviewStep({ config: { teams: ["team-1"], assignment } });

                return EditorStepDraft.summary(step, context());
            };

            expect(summary("none")).toBe("Legal · Team pool");
            expect(summary("roundRobin")).toBe("Legal · Round-robin");
            expect(summary("leastLoaded")).toBe("Legal · Least-loaded");
        });

        it("counts the routing rules", () => {
            const withRules = (count: number): string => {
                const rules = Array.from({ length: count }, (_, index) => {
                    return createRuleValue({ id: `rule-${index}` });
                });
                const assignment = StepAssignment.toConfig(createAssignmentValue({ rules }));
                const step = createReviewStep({ config: { teams: ["team-1"], assignment } });

                return EditorStepDraft.summary(step, context());
            };

            expect(withRules(0)).toBe("Legal · Team pool");
            expect(withRules(1)).toBe("Legal · Team pool · 1 routing rule");
            expect(withRules(3)).toBe("Legal · Team pool · 3 routing rules");
        });

        it("says requester can pick, after the rules", () => {
            const assignment = StepAssignment.toConfig(
                createAssignmentValue({
                    strategy: "leastLoaded",
                    allowManualPick: true,
                    rules: [createRuleValue({ id: "a" }), createRuleValue({ id: "b" })]
                })
            );
            const step = createReviewStep({ config: { teams: ["team-1", "team-2"], assignment } });

            expect(EditorStepDraft.summary(step, context())).toBe(
                "Legal + Editors · Least-loaded · 2 routing rules · requester can pick"
            );
        });

        it("leaves the strategy out when the stored one is unknown", () => {
            const step = createReviewStep({
                config: {
                    teams: ["team-1"],
                    assignment: { strategy: "weighted", allowManualPick: false, rules: [] }
                }
            });

            expect(EditorStepDraft.summary(step, context())).toBe("Legal");
        });

        it("is empty while the review step type is unavailable (teams off)", () => {
            const step = createReviewStep({ config: { teams: ["team-1"], assignment: null } });

            expect(EditorStepDraft.summary(step, context({ reviewAvailable: false }))).toBe("");
        });
    });

    describe("getStepSummary: Automation", () => {
        it("shows the automation's name", () => {
            expect(EditorStepDraft.summary(createAutomationStep(), context())).toBe("Send webhook");
        });

        it("shows the id when the definition is not listed", () => {
            const step = createAutomationStep({ config: { automationId: "gone", settings: {} } });

            expect(EditorStepDraft.summary(step, context())).toBe("gone");
        });

        it("is empty before an automation is chosen", () => {
            const step = createAutomationStep({ config: { automationId: "", settings: {} } });

            expect(EditorStepDraft.summary(step, context())).toBe("");
        });
    });

    describe("getStepSummary: AI", () => {
        it("shows the model and the tool count with the right plural", () => {
            const one = createAiStep({
                config: { instructions: "i", model: "openai/gpt-4o", tools: ["a"] }
            });
            const three = createAiStep({
                config: { instructions: "i", model: "openai/gpt-4o", tools: ["a", "b", "c"] }
            });
            const none = createAiStep({
                config: { instructions: "i", model: "openai/gpt-4o", tools: [] }
            });

            expect(EditorStepDraft.summary(one, context())).toBe("GPT-4o · 1 tool");
            expect(EditorStepDraft.summary(three, context())).toBe("GPT-4o · 3 tools");
            expect(EditorStepDraft.summary(none, context())).toBe("GPT-4o · 0 tools");
        });

        it("says no model chosen for a step without a model (QBZ-89)", () => {
            const step = createAiStep({ config: { instructions: "i", model: "", tools: [] } });

            expect(EditorStepDraft.summary(step, context())).toBe("No model chosen · 0 tools");
        });

        it("marks a retired model with its id as the name (QBZ-8)", () => {
            const step = createAiStep({
                config: { instructions: "i", model: "openai/old-model", tools: ["a", "b"] }
            });

            expect(EditorStepDraft.summary(step, context())).toBe(
                "openai/old-model (no longer offered) · 2 tools"
            );
        });

        it("cannot tell a retired model without a loaded, non-empty list", () => {
            const step = createAiStep({
                config: { instructions: "i", model: "openai/old-model", tools: [] }
            });

            expect(EditorStepDraft.summary(step, context({ aiModels: null }))).toBe(
                "openai/old-model · 0 tools"
            );
            expect(EditorStepDraft.summary(step, context({ aiModels: [] }))).toBe(
                "openai/old-model · 0 tools"
            );
        });
    });

    describe("getStepSummary: AI tools that change content (R283)", () => {
        const reader = createAiTool({ name: "readContent", changesContent: false });
        const writer = createAiTool({ name: "updateFields", changesContent: true });
        const withTools = (tools: string[], model = "openai/gpt-4o") => {
            return createAiStep({ config: { instructions: "i", model, tools } });
        };

        it("appends can change content when a chosen tool changes content", () => {
            const step = withTools(["readContent", "updateFields"]);

            expect(EditorStepDraft.summary(step, context({ aiTools: [reader, writer] }))).toBe(
                "GPT-4o · 2 tools · can change content"
            );
        });

        it("does not when no chosen tool changes content", () => {
            const step = withTools(["readContent"]);

            expect(EditorStepDraft.summary(step, context({ aiTools: [reader, writer] }))).toBe(
                "GPT-4o · 1 tool"
            );
        });

        it("ignores a kept tool name no tool lists", () => {
            const step = withTools(["gone-tool"]);

            expect(EditorStepDraft.summary(step, context({ aiTools: [reader, writer] }))).toBe(
                "GPT-4o · 1 tool"
            );
        });

        it("never appends while the tool list is not loaded or is empty", () => {
            const step = withTools(["updateFields"]);

            expect(EditorStepDraft.summary(step, context({ aiTools: null }))).toBe(
                "GPT-4o · 1 tool"
            );
            expect(EditorStepDraft.summary(step, context({ aiTools: [] }))).toBe("GPT-4o · 1 tool");
        });

        it("appends to the retired model and the no model forms too", () => {
            const retired = withTools(["readContent", "updateFields"], "openai/old-model");
            const none = withTools(["updateFields"], "");
            const tools = [reader, writer];

            expect(EditorStepDraft.summary(retired, context({ aiTools: tools }))).toBe(
                "openai/old-model (no longer offered) · 2 tools · can change content"
            );
            expect(EditorStepDraft.summary(none, context({ aiTools: tools }))).toBe(
                "No model chosen · 1 tool · can change content"
            );
        });
    });

    describe("getStepSummary: unknown type", () => {
        it("is empty", () => {
            const step = createReviewStep({ type: "custom", config: {} });

            expect(EditorStepDraft.summary(step, context())).toBe("");
        });
    });
});

describe("getStepDetails", () => {
    const context = (overrides: Partial<StepContext> = {}): StepContext => {
        return {
            teams: [
                createWorkflowTeamSummary({ id: "team-1", name: "Legal" }),
                createWorkflowTeamSummary({ id: "team-2", name: "Editors" })
            ],
            automations: [createWebhookAutomation()],
            automationsLoaded: true,
            aiModels: [createAiModel()],
            aiTools: [createAiTool()],
            aiEditable: true,
            baselineStep: null,
            references: RuleReferences.empty(),
            reviewAvailable: true,
            ...overrides
        };
    };

    describe("getStepDetails", () => {
        it("lists the reviewing teams and the assignment of a People step", () => {
            const assignment = StepAssignment.toConfig(
                createAssignmentValue({ strategy: "roundRobin" })
            );
            const step = createReviewStep({ config: { teams: ["team-2", "team-1"], assignment } });

            expect(EditorStepDraft.details(step, context())).toEqual([
                { label: "Reviewing teams", value: "Editors, Legal" },
                { label: "Assignment", value: "Round-robin" }
            ]);
        });

        it("has no rows for a People step without a team or while teams are off", () => {
            const empty = createReviewStep({ config: { teams: [], assignment: null } });
            const step = createReviewStep({ config: { teams: ["team-1"], assignment: null } });

            expect(EditorStepDraft.details(empty, context())).toEqual([]);
            expect(EditorStepDraft.details(step, context({ reviewAvailable: false }))).toEqual([]);
        });

        it("lists the model and the tools of an AI step", () => {
            const step = createAiStep({
                config: {
                    instructions: "i",
                    model: "openai/gpt-4o",
                    tools: ["readContent", "gone"]
                }
            });

            expect(EditorStepDraft.details(step, context())).toEqual([
                { label: "Model", value: "GPT-4o" },
                { label: "Tools", value: "Read content, gone" }
            ]);
        });

        it("lists the automation, and the key setting only when the settings hold one", () => {
            const plain = createAutomationStep({
                config: { automationId: "send-webhook", settings: {} }
            });
            const withUrl = createAutomationStep({
                config: {
                    automationId: "send-webhook",
                    settings: { url: "https://hooks.example/x" }
                }
            });

            expect(EditorStepDraft.details(plain, context())).toEqual([
                { label: "Automation", value: "Send webhook" }
            ]);
            expect(EditorStepDraft.details(withUrl, context())).toEqual([
                { label: "Automation", value: "Send webhook" },
                { label: "URL", value: "https://hooks.example/x" }
            ]);
        });

        it("labels the key setting with its schema title, falling back to the key name", () => {
            const step = createAutomationStep({
                config: { automationId: "send-webhook", settings: { timeout: 30, mode: "fast" } }
            });
            const titled = createWebhookAutomation({ keySetting: "timeout" });
            const untitled = createWebhookAutomation({ keySetting: "mode" });

            expect(EditorStepDraft.details(step, context({ automations: [titled] }))).toEqual([
                { label: "Automation", value: "Send webhook" },
                { label: "Timeout (seconds)", value: "30" }
            ]);
            expect(EditorStepDraft.details(step, context({ automations: [untitled] }))).toEqual([
                { label: "Automation", value: "Send webhook" },
                { label: "mode", value: "fast" }
            ]);
        });

        it("shows booleans and arrays of scalars, and no row for other values", () => {
            const make = (value: unknown) => {
                return EditorStepDraft.details(
                    createAutomationStep({
                        config: { automationId: "send-webhook", settings: { flag: value } }
                    }),
                    context({ automations: [createWebhookAutomation({ keySetting: "flag" })] })
                );
            };

            expect(make(false)).toEqual([
                { label: "Automation", value: "Send webhook" },
                { label: "flag", value: "false" }
            ]);
            expect(make(["a", 2, true])).toEqual([
                { label: "Automation", value: "Send webhook" },
                { label: "flag", value: "a, 2, true" }
            ]);
            expect(make({ nested: 1 })).toEqual([{ label: "Automation", value: "Send webhook" }]);
            expect(make(undefined)).toEqual([{ label: "Automation", value: "Send webhook" }]);
            expect(make("")).toEqual([{ label: "Automation", value: "Send webhook" }]);
        });

        it("shows no key row when the definition has no key setting", () => {
            const step = createAutomationStep({
                config: {
                    automationId: "send-webhook",
                    settings: { url: "https://hooks.example/x" }
                }
            });

            expect(
                EditorStepDraft.details(
                    step,
                    context({ automations: [createWebhookAutomation({ keySetting: null })] })
                )
            ).toEqual([{ label: "Automation", value: "Send webhook" }]);
        });
    });
});

describe("getStepWarnings", () => {
    const context = (overrides: Partial<StepContext> = {}): StepContext => {
        return {
            teams: [createWorkflowTeamSummary({ id: "team-1", name: "Legal", memberCount: 3 })],
            automations: [createWebhookAutomation()],
            automationsLoaded: true,
            aiModels: [createAiModel()],
            aiTools: [],
            aiEditable: true,
            baselineStep: null,
            references: RuleReferences.empty(),
            reviewAvailable: true,
            ...overrides
        };
    };

    const warning = (text: string): StepWarningLine => {
        return { text, severity: "warning" };
    };

    describe("getStepWarnings: People", () => {
        it("is clean when every team has members", () => {
            const lines = EditorStepDraft.warnings(createReviewStep(), context());

            expect(lines).toEqual([]);
        });

        it("names each known team without members", () => {
            const step = createReviewStep({
                config: { teams: ["team-1", "team-2", "team-3"], assignment: null }
            });
            const teams = [
                createWorkflowTeamSummary({ id: "team-1", name: "Legal", memberCount: 0 }),
                createWorkflowTeamSummary({ id: "team-2", name: "Editors", memberCount: 2 }),
                createWorkflowTeamSummary({ id: "team-3", name: "Press", memberCount: 0 })
            ];

            const lines = EditorStepDraft.warnings(step, context({ teams }));

            expect(lines).toEqual([
                warning("Legal has no members."),
                warning("Press has no members.")
            ]);
        });

        it("does not warn about a team that is not known", () => {
            const step = createReviewStep({ config: { teams: ["gone"], assignment: null } });

            const lines = EditorStepDraft.warnings(step, context());

            expect(lines).toEqual([]);
        });
    });

    describe("getStepWarnings: Automation", () => {
        it("is clean for a listed automation with valid settings", () => {
            const lines = EditorStepDraft.warnings(createAutomationStep(), context());

            expect(lines).toEqual([]);
        });

        it("warns when the stored automation no longer exists", () => {
            const step = createAutomationStep({ config: { automationId: "gone", settings: {} } });

            const lines = EditorStepDraft.warnings(step, context());

            expect(lines).toEqual([warning("The automation “gone” no longer exists.")]);
        });

        it("does not call an automation gone while the list did not load", () => {
            const step = createAutomationStep({ config: { automationId: "gone", settings: {} } });
            const notLoaded = context({ automationsLoaded: false, automations: [] });

            const lines = EditorStepDraft.warnings(step, notLoaded);

            expect(lines).toEqual([]);
        });

        it("does not warn before an automation is chosen", () => {
            const step = createAutomationStep({ config: { automationId: "", settings: {} } });

            const lines = EditorStepDraft.warnings(step, context());

            expect(lines).toEqual([]);
        });

        it("warns that saved settings no longer validate when they are unchanged (QBZ-13)", () => {
            const stored = createAutomationStep({
                config: { automationId: "send-webhook", settings: { url: 5 } }
            });

            const lines = EditorStepDraft.warnings(stored, context({ baselineStep: stored }));

            expect(lines).toHaveLength(1);
            expect(lines[0].severity).toBe("warning");
            expect(lines[0].text.startsWith("Saved settings no longer validate: ")).toBe(true);
            expect(lines[0].text.length).toBeGreaterThan(
                "Saved settings no longer validate: ".length
            );
        });

        it("says nothing once the admin changed the settings in this session (QBZ-13)", () => {
            const stored = createAutomationStep({
                config: { automationId: "send-webhook", settings: { url: 5 } }
            });
            const edited = createAutomationStep({
                config: { automationId: "send-webhook", settings: { url: 6 } }
            });

            const lines = EditorStepDraft.warnings(edited, context({ baselineStep: stored }));

            expect(lines).toEqual([]);
        });

        it("says nothing about the settings of a step that is not on the server yet", () => {
            const step = createAutomationStep({
                config: { automationId: "send-webhook", settings: { url: 5 } }
            });

            const lines = EditorStepDraft.warnings(step, context({ baselineStep: null }));

            expect(lines).toEqual([]);
        });

        it("says nothing when the stored settings still validate", () => {
            const stored = createAutomationStep();

            const lines = EditorStepDraft.warnings(stored, context({ baselineStep: stored }));

            expect(lines).toEqual([]);
        });
    });

    describe("getStepWarnings: AI", () => {
        it("is clean for an offered model", () => {
            const lines = EditorStepDraft.warnings(createAiStep(), context());

            expect(lines).toEqual([]);
        });

        it("warns about the licence when the AI editor does not exist, and only that", () => {
            const step = createAiStep({
                config: { instructions: "i", model: "openai/old-model", tools: [] }
            });
            const noEditor = context({ aiEditable: false, aiModels: null });

            const lines = EditorStepDraft.warnings(step, noEditor);

            expect(lines).toEqual([
                warning(
                    "AI Power-Ups licence missing. This step fails when reached and can be restarted once the licence is back."
                )
            ]);
        });

        it("warns about a retired model (QBZ-8)", () => {
            const step = createAiStep({
                config: { instructions: "i", model: "openai/old-model", tools: [] }
            });

            const lines = EditorStepDraft.warnings(step, context());

            expect(lines).toEqual([
                warning(
                    "The AI model “openai/old-model” is no longer offered. Choose another model; until then this step fails when reached."
                )
            ]);
        });

        it("does not call a model retired without a loaded, non-empty list, or before one is chosen", () => {
            const stored = createAiStep({
                config: { instructions: "i", model: "openai/old-model", tools: [] }
            });
            const fresh = createAiStep({ config: { instructions: "", model: "", tools: [] } });

            const notLoaded = EditorStepDraft.warnings(stored, context({ aiModels: null }));
            const emptyList = EditorStepDraft.warnings(stored, context({ aiModels: [] }));
            const noModelChosen = EditorStepDraft.warnings(fresh, context());

            expect(notLoaded).toEqual([]);
            expect(emptyList).toEqual([]);
            expect(noModelChosen).toEqual([]);
        });
    });

    describe("getStepWarnings: unknown type", () => {
        it("has none", () => {
            const step = createReviewStep({ type: "custom", config: {} });

            const lines = EditorStepDraft.warnings(step, context());

            expect(lines).toEqual([]);
        });
    });

    describe("getStepWarnings: People rules (R299, R312)", () => {
        const references = createRuleReferences({
            users: [createReferenceLabel({ id: "user-out", label: "Maja Kos" })],
            folders: [
                createReferenceLabel({ id: "fx", label: "Deleted folder", state: "deleted" })
            ],
            userTeamIds: { "user-out": ["team-7"] }
        });

        const stepWith = (rules: RuleValue[]) => {
            const assignment = StepAssignment.toConfig(createAssignmentValue({ rules }));

            return createReviewStep({ config: { teams: ["team-1"], assignment } });
        };

        it("is clean for rules without an issue", () => {
            const step = stepWith([createRuleValue({ id: "a" })]);

            const lines = EditorStepDraft.warnings(step, context({ references }));

            expect(lines).toEqual([]);
        });

        it("marks a rule warning as a warning, prefixed with its position and carrying the rule id", () => {
            const step = stepWith([
                createRuleValue({ id: "a" }),
                createRuleValue({
                    id: "b",
                    folder: { id: "fx", type: "cms:article", includeDescendants: false }
                })
            ]);

            const lines = EditorStepDraft.warnings(step, context({ references }));

            expect(lines).toEqual([
                {
                    text: "Rule 2: The folder no longer exists.",
                    severity: "warning",
                    ruleId: "b"
                }
            ]);
        });

        it("marks the live error lines as errors, in rule order", () => {
            const step = stepWith([
                createRuleValue({ id: "a", target: null }),
                createRuleValue({ id: "b", target: { type: "user", id: "user-out" } })
            ]);

            const lines = EditorStepDraft.warnings(step, context({ references }));

            expect(lines).toEqual([
                {
                    text: "Rule 1: Choose who this rule assigns to.",
                    severity: "error",
                    ruleId: "a"
                },
                {
                    text: "Rule 2: Maja Kos is no longer in the reviewing teams.",
                    severity: "error",
                    ruleId: "b"
                }
            ]);
        });

        it("lists the rule lines before the step's own team warnings", () => {
            const step = stepWith([createRuleValue({ id: "a", target: null })]);
            const teams = [
                createWorkflowTeamSummary({ id: "team-1", name: "Legal", memberCount: 0 })
            ];

            const lines = EditorStepDraft.warnings(step, context({ teams, references }));

            expect(lines.map(line => line.text)).toEqual([
                "Rule 1: Choose who this rule assigns to.",
                "Legal has no members."
            ]);
            expect(lines.map(line => line.severity)).toEqual(["error", "warning"]);
            expect(lines[1].ruleId).toBeUndefined();
        });

        it("orders by rule position, errors before warnings within a rule, then step lines", () => {
            const folder = { id: "fx", type: "cms:article", includeDescendants: false };
            const step = stepWith([
                createRuleValue({ id: "a", folder }),
                createRuleValue({ id: "b", target: null, folder })
            ]);
            const teams = [
                createWorkflowTeamSummary({ id: "team-1", name: "Legal", memberCount: 0 })
            ];

            const lines = EditorStepDraft.warnings(step, context({ teams, references }));

            expect(lines.map(line => `${line.severity}: ${line.text}`)).toEqual([
                "warning: Rule 1: The folder no longer exists.",
                "error: Rule 2: Choose who this rule assigns to.",
                "warning: Rule 2: The folder no longer exists.",
                "warning: Legal has no members."
            ]);
        });

        it("follows the rule's current position", () => {
            const first = createRuleValue({ id: "a", target: null });
            const second = createRuleValue({ id: "b" });

            const before = EditorStepDraft.warnings(stepWith([first, second]), context());
            const after = EditorStepDraft.warnings(stepWith([second, first]), context());

            expect(before.map(line => line.text)).toEqual([
                "Rule 1: Choose who this rule assigns to."
            ]);
            expect(after.map(line => line.text)).toEqual([
                "Rule 2: Choose who this rule assigns to."
            ]);
        });
    });

    describe("getStepWarnings: teams off (R309)", () => {
        it("has the single teams-off line for a People step, whatever else is wrong", () => {
            const assignment = StepAssignment.toConfig(
                createAssignmentValue({ rules: [createRuleValue({ id: "a", target: null })] })
            );
            const step = createReviewStep({ config: { teams: ["team-1"], assignment } });
            const teams = [
                createWorkflowTeamSummary({ id: "team-1", name: "Legal", memberCount: 0 })
            ];

            const lines = EditorStepDraft.warnings(
                step,
                context({ teams, reviewAvailable: false })
            );

            expect(lines).toEqual([warning(TEAMS_OFF_STEP_MESSAGE)]);
            expect(TEAMS_OFF_STEP_MESSAGE).toBe(
                "This step needs teams, which are not enabled. It can't be edited."
            );
        });

        it("leaves the Automation and AI steps alone", () => {
            const off = context({ reviewAvailable: false });

            const automation = EditorStepDraft.warnings(createAutomationStep(), off);
            const ai = EditorStepDraft.warnings(createAiStep(), off);

            expect(automation).toEqual([]);
            expect(ai).toEqual([]);
        });
    });
});

describe("getAutomationWarnings", () => {
    const WEBHOOK = createWebhookAutomation();

    const SLACK = createAutomationDefinition({
        id: "post-to-slack",
        name: "Post to Slack",
        models: ["cms.*"],
        settingsSchema: null
    });

    describe("getAutomationWarnings (R274, QBZ-13)", () => {
        it("has no warning for a step with no automation", () => {
            expect(
                EditorStepDraft.automationWarnings({
                    definitions: [WEBHOOK],
                    selectedId: null,
                    storedSettings: undefined,
                    settingsPristine: true
                })
            ).toEqual({ warning: null, settingsWarning: null });
        });

        it("warns when the stored automation is not listed, with the id standing for the name", () => {
            const warnings = EditorStepDraft.automationWarnings({
                definitions: [WEBHOOK],
                selectedId: "gone",
                storedSettings: { url: "https://x.test" },
                settingsPristine: true
            });

            expect(warnings).toEqual({
                warning: "The automation “gone” no longer exists.",
                settingsWarning: null
            });
        });

        it("warns that saved settings no longer validate, only while they are unchanged", () => {
            const pristine = EditorStepDraft.automationWarnings({
                definitions: [WEBHOOK],
                selectedId: "send-webhook",
                storedSettings: { timeout: 500 },
                settingsPristine: true
            });
            const changed = EditorStepDraft.automationWarnings({
                definitions: [WEBHOOK],
                selectedId: "send-webhook",
                storedSettings: { timeout: 500 },
                settingsPristine: false
            });

            expect(pristine.warning).toBeNull();
            expect(
                pristine.settingsWarning?.startsWith("Saved settings no longer validate: ")
            ).toBe(true);
            expect(changed.settingsWarning).toBeNull();
        });

        it("has no settings warning when the stored settings are valid or were never filled", () => {
            const valid = EditorStepDraft.automationWarnings({
                definitions: [WEBHOOK],
                selectedId: "send-webhook",
                storedSettings: { url: "https://x.test" },
                settingsPristine: true
            });
            const empty = EditorStepDraft.automationWarnings({
                definitions: [WEBHOOK],
                selectedId: "send-webhook",
                storedSettings: {},
                settingsPristine: true
            });

            expect(valid.settingsWarning).toBeNull();
            expect(empty.settingsWarning).toBeNull();
        });

        it("has no settings warning for a definition with no settings schema", () => {
            const warnings = EditorStepDraft.automationWarnings({
                definitions: [SLACK],
                selectedId: "post-to-slack",
                storedSettings: { anything: "x" },
                settingsPristine: true
            });

            expect(warnings).toEqual({ warning: null, settingsWarning: null });
        });
    });
});

describe("createNewStep", () => {
    it("takes the Orange colour, an empty title and no description", () => {
        const step = EditorStepDraft.create({ id: "s1", type: "review", transports: [] });

        expect(step).toMatchObject({
            id: "s1",
            type: "review",
            title: "",
            color: "var(--color-primary-500)",
            description: null
        });
    });

    it("starts a People step with no team and the review defaults (R270)", () => {
        const step = EditorStepDraft.create({ id: "s1", type: "review", transports: [] });

        expect(step.config).toEqual({
            teams: [],
            assignment: { strategy: "none", allowManualPick: false, rules: [] }
        });
    });

    it("starts an Automation step with no automation and no settings", () => {
        const step = EditorStepDraft.create({ id: "s1", type: "automation", transports: [] });

        expect(step.config).toEqual({ automationId: "", settings: {} });
    });

    it("starts an AI step with no model (QBZ-89)", () => {
        const step = EditorStepDraft.create({ id: "s1", type: "ai", transports: [] });

        expect(step.config).toEqual({ instructions: "", model: "", tools: [] });
    });

    it("ticks e-mail on a new People step when that transport exists (R272, QBZ-45)", () => {
        const transports = [
            createNotificationTransport({ id: "e-mail" }),
            createNotificationTransport({ id: "slack" })
        ];

        const step = EditorStepDraft.create({ id: "s1", type: "review", transports });

        expect(step.notificationIds).toEqual(["e-mail"]);
    });

    it("ticks nothing when there is no e-mail transport", () => {
        const step = EditorStepDraft.create({
            id: "s1",
            type: "review",
            transports: [createNotificationTransport({ id: "slack" })]
        });

        expect(step.notificationIds).toEqual([]);
    });

    it("ticks nothing on other types, even with an e-mail transport", () => {
        const transports = [createNotificationTransport({ id: "e-mail" })];

        expect(
            EditorStepDraft.create({ id: "a", type: "automation", transports }).notificationIds
        ).toEqual([]);
        expect(EditorStepDraft.create({ id: "b", type: "ai", transports }).notificationIds).toEqual(
            []
        );
    });

    it("gives every call its own config objects", () => {
        const first = EditorStepDraft.create({ id: "a", type: "review", transports: [] });
        const second = EditorStepDraft.create({ id: "b", type: "review", transports: [] });

        expect(first.config).not.toBe(second.config);
    });
});
