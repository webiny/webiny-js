// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { EditorDtoMapper } from "./EditorDtoMapper.js";
import { createAiToolDto } from "~/admin/editor/testing/editorFixtures.js";
import { createAutomationDefinitionDto } from "~/admin/editor/testing/editorFixtures.js";
import { createEditorStepTypeDto } from "~/admin/editor/testing/editorFixtures.js";
import { EDITOR_CREATED_ON } from "~/admin/editor/testing/editorFixtures.js";
import { EDITOR_SAVED_ON } from "~/admin/editor/testing/editorFixtures.js";
import { createEditorActorDto } from "~/admin/editor/testing/editorFixtures.js";
import { createEditorStepDto } from "~/admin/editor/testing/editorFixtures.js";
import { createEditorWorkflowDto } from "~/admin/editor/testing/editorFixtures.js";
import { createRoutingInspection } from "~/admin/editor/testing/editorFixtures.js";
import { createRoutingInspectionDto } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelPageDto } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowModelRowDto } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowUserDto } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowUserListDto } from "~/admin/editor/testing/editorFixtures.js";
import type { RoutingInspectionDto } from "./dto.js";

describe("EditorDtoMapper.aiTool", () => {
    it("maps every field of a tool", () => {
        const dto = createAiToolDto({
            name: "rewriteContent",
            label: "Rewrite content",
            summary: "Rewrites a field.",
            changesContent: true
        });

        expect(EditorDtoMapper.aiTool(dto)).toEqual({
            name: "rewriteContent",
            label: "Rewrite content",
            summary: "Rewrites a field.",
            changesContent: true
        });
    });

    it("drops the model-facing description and title a response may still carry", () => {
        const dto = {
            ...createAiToolDto({ label: "Read fields", summary: "Reads every field." }),
            title: "Read target",
            description: "Reads the content under review: its title and every field"
        };

        const tool = EditorDtoMapper.aiTool(dto);

        expect(tool.summary).toBe("Reads every field.");
        expect(tool).not.toHaveProperty("description");
        expect(tool).not.toHaveProperty("title");
    });

    it("keeps a read-only tool as not changing content", () => {
        expect(
            EditorDtoMapper.aiTool(createAiToolDto({ changesContent: false })).changesContent
        ).toBe(false);
    });

    it("maps an absent changesContent to false", () => {
        const dto = createAiToolDto();
        Reflect.deleteProperty(dto, "changesContent");

        expect(EditorDtoMapper.aiTool(dto).changesContent).toBe(false);
    });
});

describe("EditorDtoMapper.automationDefinition", () => {
    it("maps the id, the name, the scope and the settings schema", () => {
        const settingsSchema = {
            type: "object",
            description: "Checks every link.",
            properties: { timeout: { type: "number" } }
        };
        const dto = createAutomationDefinitionDto({
            id: "automation-7",
            name: "Check links",
            models: ["cms.*", "wb.page"],
            settingsSchema
        });

        expect(EditorDtoMapper.automationDefinition(dto)).toEqual({
            id: "automation-7",
            name: "Check links",
            models: ["cms.*", "wb.page"],
            settingsSchema,
            keySetting: null
        });
    });

    it("maps the key setting", () => {
        const dto = createAutomationDefinitionDto({ keySetting: "url" });

        expect(EditorDtoMapper.automationDefinition(dto).keySetting).toBe("url");
    });

    it("maps a null settings schema to null (an automation without settings)", () => {
        const dto = createAutomationDefinitionDto({ settingsSchema: null });

        expect(EditorDtoMapper.automationDefinition(dto).settingsSchema).toBeNull();
    });

    it("maps a settings schema that is not an object to null", () => {
        const dto = createAutomationDefinitionDto({ settingsSchema: ["x"] });

        expect(EditorDtoMapper.automationDefinition(dto).settingsSchema).toBeNull();
    });
});

describe("EditorDtoMapper.stepType", () => {
    it("maps an available type with its config schema", () => {
        const configSchema = { type: "object", properties: { teams: { type: "array" } } };
        const dto = createEditorStepTypeDto({
            type: "review",
            title: "Review",
            configSchema
        });

        expect(EditorDtoMapper.stepType(dto)).toEqual({
            type: "review",
            title: "Review",
            available: true,
            unavailableReason: null,
            configSchema
        });
    });

    it("keeps the reason of an unavailable type", () => {
        const dto = createEditorStepTypeDto({
            type: "ai",
            title: "AI",
            available: false,
            unavailableReason: "Requires the AI Power-Ups licence."
        });

        const stepType = EditorDtoMapper.stepType(dto);

        expect(stepType.available).toBe(false);
        expect(stepType.unavailableReason).toBe("Requires the AI Power-Ups licence.");
        expect(stepType.configSchema).toBeNull();
    });

    it("maps an absent reason and an absent schema to null", () => {
        const dto = createEditorStepTypeDto();
        Reflect.deleteProperty(dto, "unavailableReason");
        Reflect.deleteProperty(dto, "configSchema");

        const stepType = EditorDtoMapper.stepType(dto);

        expect(stepType.unavailableReason).toBeNull();
        expect(stepType.configSchema).toBeNull();
    });

    it("maps a schema that is not an object to null", () => {
        const dto = createEditorStepTypeDto({ configSchema: "not a schema" });

        expect(EditorDtoMapper.stepType(dto).configSchema).toBeNull();
    });
});

describe("EditorDtoMapper.workflow", () => {
    it("maps every field of a workflow", () => {
        const dto = createEditorWorkflowDto({
            id: "workflow-7",
            name: "Page review",
            models: ["wb.page"],
            steps: [
                createEditorStepDto({
                    id: "step-a",
                    title: "Legal",
                    color: "#3B6FD4",
                    description: "Check the claims.",
                    type: "review",
                    notifications: [{ id: "e-mail" }, { id: "slack" }],
                    config: { teams: ["team-9"] }
                })
            ],
            createdBy: createEditorActorDto({ id: "user-5", displayName: "Maja Kos" }),
            savedBy: createEditorActorDto({ id: "user-6", displayName: "Luka Peric" })
        });

        const workflow = EditorDtoMapper.workflow(dto);

        expect(workflow).toEqual({
            id: "workflow-7",
            name: "Page review",
            models: ["wb.page"],
            steps: [
                {
                    id: "step-a",
                    title: "Legal",
                    color: "#3B6FD4",
                    description: "Check the claims.",
                    type: "review",
                    notificationIds: ["e-mail", "slack"],
                    config: { teams: ["team-9"] }
                }
            ],
            createdOn: EDITOR_CREATED_ON,
            savedOn: EDITOR_SAVED_ON,
            createdBy: { id: "user-5", displayName: "Maja Kos" },
            savedBy: { id: "user-6", displayName: "Luka Peric" }
        });
    });

    it("keeps savedOn and createdOn as the identical strings (D131, Review Focus 1)", () => {
        const dto = createEditorWorkflowDto({
            createdOn: "2026-10-17T08:00:00.000Z",
            savedOn: "2026-10-18T09:15:30.123Z"
        });

        const workflow = EditorDtoMapper.workflow(dto);

        expect(workflow.savedOn).toBe("2026-10-18T09:15:30.123Z");
        expect(workflow.createdOn).toBe("2026-10-17T08:00:00.000Z");
        expect(typeof workflow.savedOn).toBe("string");
    });

    it("keeps a savedOn string without milliseconds untouched", () => {
        const dto = createEditorWorkflowDto({ savedOn: "2026-10-18T09:15:30Z" });

        expect(EditorDtoMapper.workflow(dto).savedOn).toBe("2026-10-18T09:15:30Z");
    });

    it("maps a missing description to null", () => {
        const step = createEditorStepDto();
        Reflect.deleteProperty(step, "description");
        const dto = createEditorWorkflowDto({ steps: [step] });

        expect(EditorDtoMapper.workflow(dto).steps[0].description).toBeNull();
    });

    it("maps a step without notifications to an empty id list", () => {
        const dto = createEditorWorkflowDto({
            steps: [createEditorStepDto({ notifications: [] })]
        });

        expect(EditorDtoMapper.workflow(dto).steps[0].notificationIds).toEqual([]);
    });

    it("keeps a step of an unknown type and a config of any shape as they are", () => {
        const config = { anything: [1, { nested: true }], other: null };
        const dto = createEditorWorkflowDto({
            steps: [createEditorStepDto({ type: "future", config })]
        });

        const step = EditorDtoMapper.workflow(dto).steps[0];

        expect(step.type).toBe("future");
        expect(step.config).toBe(config);
    });

    it("keeps the order of the steps and an empty workflow", () => {
        const dto = createEditorWorkflowDto({
            steps: [
                createEditorStepDto({ id: "step-2" }),
                createEditorStepDto({ id: "step-1" }),
                createEditorStepDto({ id: "step-3" })
            ]
        });

        expect(EditorDtoMapper.workflow(dto).steps.map(step => step.id)).toEqual([
            "step-2",
            "step-1",
            "step-3"
        ]);
        expect(EditorDtoMapper.workflow(createEditorWorkflowDto({ steps: [] })).steps).toEqual([]);
    });

    it("does not change the DTO", () => {
        const dto = createEditorWorkflowDto();
        const before = JSON.stringify(dto);

        EditorDtoMapper.workflow(dto);

        expect(JSON.stringify(dto)).toBe(before);
    });
});

describe("EditorDtoMapper.routingInspection", () => {
    it("maps every field of a rule decision", () => {
        const dto = createRoutingInspectionDto({
            owner: { id: "user-2", displayName: "Ivan Horvat" },
            source: "rule",
            ruleId: "rule-2",
            strategy: "none",
            trace: [
                {
                    ruleId: "rule-1",
                    outcome: "notMatched",
                    reason: null,
                    failedConditions: ["requesterTeam"]
                },
                { ruleId: "rule-2", outcome: "matched", reason: null, failedConditions: [] }
            ]
        });

        const result = EditorDtoMapper.routingInspection(dto);

        expect(result).toEqual(
            createRoutingInspection({
                owner: { id: "user-2", displayName: "Ivan Horvat" },
                source: "rule",
                ruleId: "rule-2",
                strategy: "none",
                trace: [
                    {
                        ruleId: "rule-1",
                        outcome: "notMatched",
                        reason: null,
                        failedConditions: ["requesterTeam"]
                    },
                    { ruleId: "rule-2", outcome: "matched", reason: null, failedConditions: [] }
                ]
            })
        );
    });

    it("maps every trace outcome, the failed conditions and the reasons", () => {
        const dto = createRoutingInspectionDto({
            trace: [
                {
                    ruleId: "rule-1",
                    outcome: "notMatched",
                    reason: null,
                    failedConditions: ["requesterUser", "folder"]
                },
                {
                    ruleId: "rule-2",
                    outcome: "skipped",
                    reason: "Excluded from reviews.",
                    failedConditions: []
                },
                { ruleId: "rule-3", outcome: "matched", reason: null, failedConditions: [] },
                { ruleId: "rule-4", outcome: "notEvaluated", reason: null, failedConditions: [] }
            ]
        });

        const trace = EditorDtoMapper.routingInspection(dto).trace;

        expect(trace.map(entry => entry.outcome)).toEqual([
            "notMatched",
            "skipped",
            "matched",
            "notEvaluated"
        ]);
        expect(trace[0].failedConditions).toEqual(["requesterUser", "folder"]);
        expect(trace[1].reason).toBe("Excluded from reviews.");
        expect(trace[3].reason).toBeNull();
    });

    it("maps a missing trace and a missing skipped list to empty lists (final wave 10)", () => {
        const dto = createRoutingInspectionDto({});
        const missing = { ...dto, trace: null, skipped: null } as unknown as RoutingInspectionDto;

        const result = EditorDtoMapper.routingInspection(missing);

        expect(result.trace).toEqual([]);
        expect(result.skipped).toEqual([]);
    });

    it("keeps the order of the trace as the server returned it", () => {
        const dto = createRoutingInspectionDto({
            trace: [
                { ruleId: "rule-b", outcome: "matched", reason: null, failedConditions: [] },
                { ruleId: "rule-a", outcome: "notEvaluated", reason: null, failedConditions: [] }
            ]
        });

        const ids = EditorDtoMapper.routingInspection(dto).trace.map(entry => entry.ruleId);

        expect(ids).toEqual(["rule-b", "rule-a"]);
    });

    it("maps a pool decision without an owner", () => {
        const dto = createRoutingInspectionDto({
            owner: null,
            source: "pool",
            ruleId: null,
            trace: []
        });

        const result = EditorDtoMapper.routingInspection(dto);

        expect(result.owner).toBeNull();
        expect(result.source).toBe("pool");
        expect(result.ruleId).toBeNull();
        expect(result.trace).toEqual([]);
    });

    it("maps the narrowed team, the first candidate ids and the candidate count", () => {
        const dto = createRoutingInspectionDto({
            owner: { id: "user-3", displayName: "Maja Kos" },
            source: "roundRobin",
            ruleId: "rule-1",
            strategy: "roundRobin",
            narrowedTeamId: "team-2",
            candidateIds: ["user-3", "user-4", "user-5"],
            candidateCount: 7
        });

        const result = EditorDtoMapper.routingInspection(dto);

        expect(result.narrowedTeamId).toBe("team-2");
        expect(result.candidateIds).toEqual(["user-3", "user-4", "user-5"]);
        expect(result.candidateCount).toBe(7);
        expect(result.strategy).toBe("roundRobin");
        expect(result.source).toBe("roundRobin");
    });

    it("maps the skipped people, a null display name stays null", () => {
        const dto = createRoutingInspectionDto({
            skipped: [
                { userId: "user-6", displayName: "Luka Peric", reason: "Excluded from reviews." },
                { userId: "user-7", displayName: null, reason: "Can't read this content." }
            ]
        });

        expect(EditorDtoMapper.routingInspection(dto).skipped).toEqual([
            { userId: "user-6", displayName: "Luka Peric", reason: "Excluded from reviews." },
            { userId: "user-7", displayName: null, reason: "Can't read this content." }
        ]);
    });

    it("maps each configured strategy and an unknown string to none", () => {
        const roundRobinDto = createRoutingInspectionDto({ strategy: "roundRobin" });
        const leastLoadedDto = createRoutingInspectionDto({ strategy: "leastLoaded" });
        const noneDto = createRoutingInspectionDto({ strategy: "none" });
        const unknownDto = createRoutingInspectionDto({ strategy: "somethingNew" });

        const roundRobin = EditorDtoMapper.routingInspection(roundRobinDto);
        const leastLoaded = EditorDtoMapper.routingInspection(leastLoadedDto);
        const none = EditorDtoMapper.routingInspection(noneDto);
        const unknown = EditorDtoMapper.routingInspection(unknownDto);

        expect(roundRobin.strategy).toBe("roundRobin");
        expect(leastLoaded.strategy).toBe("leastLoaded");
        expect(none.strategy).toBe("none");
        expect(unknown.strategy).toBe("none");
    });

    it("maps absent optional fields to their empty values", () => {
        const dto = createRoutingInspectionDto();
        Reflect.deleteProperty(dto, "narrowedTeamId");
        Reflect.deleteProperty(dto, "candidateIds");
        Reflect.deleteProperty(dto, "candidateCount");
        const entry = dto.trace[0];
        Reflect.deleteProperty(entry, "failedConditions");
        Reflect.deleteProperty(entry, "reason");

        const result = EditorDtoMapper.routingInspection(dto);

        expect(result.narrowedTeamId).toBeNull();
        expect(result.candidateIds).toEqual([]);
        expect(result.candidateCount).toBe(0);
        expect(result.trace[0].failedConditions).toEqual([]);
        expect(result.trace[0].reason).toBeNull();
    });

    it("does not share its arrays with the DTO", () => {
        const dto: RoutingInspectionDto = createRoutingInspectionDto({
            candidateIds: ["user-3"],
            candidateCount: 1,
            trace: [
                {
                    ruleId: "rule-1",
                    outcome: "notMatched",
                    reason: null,
                    failedConditions: ["folder"]
                }
            ],
            skipped: [{ userId: "user-6", displayName: null, reason: "Excluded from reviews." }]
        });

        const result = EditorDtoMapper.routingInspection(dto);

        expect(result.candidateIds).not.toBe(dto.candidateIds);
        expect(result.trace).not.toBe(dto.trace);
        expect(result.trace[0].failedConditions).not.toBe(dto.trace[0].failedConditions);
        expect(result.skipped).not.toBe(dto.skipped);
    });
});

describe("EditorDtoMapper.modelPage", () => {
    it("maps the rows and the meta into a page", () => {
        const dto = createWorkflowModelPageDto({
            rows: [
                createWorkflowModelRowDto({
                    model: "cms.article",
                    modelId: "article",
                    name: "Article",
                    workflow: { id: "workflow-1", name: "Article review", stepCount: 1 }
                }),
                createWorkflowModelRowDto({
                    model: "cms.author",
                    modelId: "author",
                    name: "Author",
                    workflow: null
                })
            ],
            meta: { cursor: "cursor-2", hasMoreItems: true }
        });

        expect(EditorDtoMapper.modelPage(dto)).toEqual({
            rows: [
                {
                    model: "cms.article",
                    modelId: "article",
                    name: "Article",
                    workflow: { id: "workflow-1", name: "Article review", stepCount: 1 }
                },
                { model: "cms.author", modelId: "author", name: "Author", workflow: null }
            ],
            cursor: "cursor-2",
            hasMoreItems: true
        });
    });

    it("maps a last page and an empty page", () => {
        const page = EditorDtoMapper.modelPage(
            createWorkflowModelPageDto({ rows: [], meta: { cursor: null, hasMoreItems: false } })
        );

        expect(page).toEqual({ rows: [], cursor: null, hasMoreItems: false });
    });

    it("maps an absent cursor to null and an absent workflow to null", () => {
        const row = createWorkflowModelRowDto();
        Reflect.deleteProperty(row, "workflow");
        const dto = createWorkflowModelPageDto({ rows: [row] });
        Reflect.deleteProperty(dto.meta, "cursor");

        const page = EditorDtoMapper.modelPage(dto);

        expect(page.cursor).toBeNull();
        expect(page.rows[0].workflow).toBeNull();
    });
});

describe("EditorDtoMapper.userList", () => {
    it("maps every user with its id, display name and team ids and keeps the missing ids", () => {
        const dto = createWorkflowUserListDto({
            users: [
                createWorkflowUserDto({
                    id: "user-1",
                    displayName: "Ivan Horvat",
                    teamIds: ["team-1", "team-2"],
                    teams: [
                        { id: "team-1", name: "Editors" },
                        { id: "team-2", name: "Legal" }
                    ]
                }),
                createWorkflowUserDto({ id: "user-2", displayName: "Maja Kos", teamIds: [] })
            ],
            missingIds: ["user-gone"]
        });

        expect(EditorDtoMapper.userList(dto)).toEqual({
            users: [
                {
                    id: "user-1",
                    displayName: "Ivan Horvat",
                    teamIds: ["team-1", "team-2"],
                    teams: [
                        { id: "team-1", name: "Editors" },
                        { id: "team-2", name: "Legal" }
                    ]
                },
                { id: "user-2", displayName: "Maja Kos", teamIds: [], teams: [] }
            ],
            missingIds: ["user-gone"]
        });
    });

    it("keeps the order the server returned", () => {
        const dto = createWorkflowUserListDto({
            users: [
                createWorkflowUserDto({ id: "user-b", displayName: "Bea" }),
                createWorkflowUserDto({ id: "user-a", displayName: "Ana" })
            ]
        });

        const ids = EditorDtoMapper.userList(dto).users.map(user => user.id);

        expect(ids).toEqual(["user-b", "user-a"]);
    });

    it("maps an absent teamIds to an empty list", () => {
        const user = createWorkflowUserDto({ id: "user-1" });
        Reflect.deleteProperty(user, "teamIds");

        const dto = createWorkflowUserListDto({ users: [user] });

        const result = EditorDtoMapper.userList(dto);

        expect(result.users[0].teamIds).toEqual([]);
    });

    it("maps an empty answer to empty lists", () => {
        const dto = createWorkflowUserListDto({ users: [], missingIds: [] });

        const result = EditorDtoMapper.userList(dto);

        expect(result).toEqual({ users: [], missingIds: [] });
    });

    it("does not share the arrays of the DTO", () => {
        const dto = createWorkflowUserListDto({
            users: [createWorkflowUserDto({ teamIds: ["team-1"] })],
            missingIds: ["user-gone"]
        });

        const result = EditorDtoMapper.userList(dto);

        expect(result.users[0].teamIds).not.toBe(dto.users[0].teamIds);
        expect(result.missingIds).not.toBe(dto.missingIds);
    });
});

describe("EditorDtoMapper.jsonSchema", () => {
    it("keeps an object schema as it is", () => {
        const schema = { type: "object", properties: { name: { type: "string" } } };

        expect(EditorDtoMapper.jsonSchema(schema)).toBe(schema);
    });

    it("answers null for null and undefined", () => {
        expect(EditorDtoMapper.jsonSchema(null)).toBeNull();
        expect(EditorDtoMapper.jsonSchema(undefined)).toBeNull();
    });

    it("answers null for a value that is not an object schema", () => {
        expect(EditorDtoMapper.jsonSchema("object")).toBeNull();
        expect(EditorDtoMapper.jsonSchema(12)).toBeNull();
        expect(EditorDtoMapper.jsonSchema(true)).toBeNull();
        expect(EditorDtoMapper.jsonSchema([{ type: "object" }])).toBeNull();
    });
});
