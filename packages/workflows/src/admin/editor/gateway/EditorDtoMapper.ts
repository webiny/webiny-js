import type { JsonSchema } from "@webiny/app-admin/features/formModel/jsonSchema/JsonSchema.js";
import type { AiToolDto } from "./dto.js";
import type { AutomationDefinitionDto } from "./dto.js";
import type { EditorStepDto } from "./dto.js";
import type { EditorStepTypeDto } from "./dto.js";
import type { EditorWorkflowDto } from "./dto.js";
import type { RoutingInspectionDto } from "./dto.js";
import type { RoutingSkippedPersonDto } from "./dto.js";
import type { RoutingTraceEntryDto } from "./dto.js";
import type { WorkflowModelPageDto } from "./dto.js";
import type { WorkflowModelRowDto } from "./dto.js";
import type { WorkflowUserDto } from "./dto.js";
import type { WorkflowUserListDto } from "./dto.js";
import type { AiTool } from "~/admin/editor/domain/types.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";
import type { EditorWorkflow } from "~/admin/editor/domain/types.js";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { RoutingOwner } from "~/admin/editor/domain/types.js";
import type { RoutingSkippedPerson } from "~/admin/editor/domain/types.js";
import type { RoutingTraceEntry } from "~/admin/editor/domain/types.js";
import type { WorkflowModelPage } from "~/admin/editor/domain/types.js";
import type { WorkflowModelRow } from "~/admin/editor/domain/types.js";
import type { WorkflowUserList } from "~/admin/editor/domain/types.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";

export class EditorDtoMapper {
    static aiTool(dto: AiToolDto): AiTool {
        return {
            name: dto.name,
            label: dto.label,
            summary: dto.summary,
            changesContent: dto.changesContent ?? false
        };
    }

    static automationDefinition(dto: AutomationDefinitionDto): AutomationDefinition {
        return {
            id: dto.id,
            name: dto.name,
            models: dto.models,
            settingsSchema: EditorDtoMapper.jsonSchema(dto.settingsSchema),
            keySetting: dto.keySetting ?? null
        };
    }

    static stepType(dto: EditorStepTypeDto): EditorStepType {
        return {
            type: dto.type,
            title: dto.title,
            available: dto.available,
            unavailableReason: dto.unavailableReason ?? null,
            configSchema: EditorDtoMapper.jsonSchema(dto.configSchema)
        };
    }

    /*
     * Maps a `WorkflowsWorkflow`. `savedOn` and `createdOn` stay the exact strings the server sent:
     * the store call sends `savedOn` back and the server compares strings (D131).
     */
    static workflow(dto: EditorWorkflowDto): EditorWorkflow {
        return {
            id: dto.id,
            name: dto.name,
            models: dto.models,
            steps: dto.steps.map(EditorDtoMapper.step),
            createdOn: dto.createdOn,
            savedOn: dto.savedOn,
            createdBy: { id: dto.createdBy.id, displayName: dto.createdBy.displayName },
            savedBy: { id: dto.savedBy.id, displayName: dto.savedBy.displayName }
        };
    }

    static routingInspection(dto: RoutingInspectionDto): RoutingInspection {
        const owner: RoutingOwner | null = dto.owner
            ? { id: dto.owner.id, displayName: dto.owner.displayName }
            : null;

        return {
            owner,
            source: dto.source,
            ruleId: dto.ruleId ?? null,
            strategy: EditorDtoMapper.assignmentStrategy(dto.strategy),
            narrowedTeamId: dto.narrowedTeamId ?? null,
            candidateIds: [...(dto.candidateIds ?? [])],
            candidateCount: dto.candidateCount ?? 0,
            trace: (dto.trace ?? []).map(EditorDtoMapper.traceEntry),
            skipped: (dto.skipped ?? []).map(EditorDtoMapper.skippedPerson)
        };
    }

    static modelPage(dto: WorkflowModelPageDto): WorkflowModelPage {
        return {
            rows: dto.rows.map(EditorDtoMapper.modelRow),
            cursor: dto.meta.cursor ?? null,
            hasMoreItems: dto.meta.hasMoreItems
        };
    }

    static userList(dto: WorkflowUserListDto): WorkflowUserList {
        return {
            users: dto.users.map(EditorDtoMapper.user),
            missingIds: [...dto.missingIds]
        };
    }

    /*
     * The server sends a JSON schema as untyped JSON. An object is a schema; `null` and anything else
     * (no schema, a malformed value) is no schema, so the editor shows no generated form for it.
     */
    static jsonSchema(value: unknown): JsonSchema | null {
        if (EditorDtoMapper.isJsonSchema(value)) {
            return value;
        }
        return null;
    }

    private static isJsonSchema(value: unknown): value is JsonSchema {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }

    private static step(dto: EditorStepDto): EditorStep {
        return {
            id: dto.id,
            title: dto.title,
            color: dto.color,
            description: dto.description ?? null,
            type: dto.type,
            notificationIds: dto.notifications.map(notification => notification.id),
            config: dto.config
        };
    }

    private static assignmentStrategy(strategy: string): RoutingStrategy {
        if (strategy === "roundRobin") {
            return "roundRobin";
        }
        if (strategy === "leastLoaded") {
            return "leastLoaded";
        }
        return "none";
    }

    private static traceEntry(dto: RoutingTraceEntryDto): RoutingTraceEntry {
        return {
            ruleId: dto.ruleId,
            outcome: dto.outcome,
            reason: dto.reason ?? null,
            failedConditions: [...(dto.failedConditions ?? [])]
        };
    }

    private static skippedPerson(dto: RoutingSkippedPersonDto): RoutingSkippedPerson {
        return {
            userId: dto.userId,
            displayName: dto.displayName ?? null,
            reason: dto.reason
        };
    }

    private static modelRow(dto: WorkflowModelRowDto): WorkflowModelRow {
        const workflow = dto.workflow ?? null;
        return {
            model: dto.model,
            modelId: dto.modelId,
            name: dto.name,
            workflow: workflow
                ? { id: workflow.id, name: workflow.name, stepCount: workflow.stepCount }
                : null
        };
    }

    private static user(dto: WorkflowUserDto): WorkflowUserSummary {
        return {
            id: dto.id,
            displayName: dto.displayName,
            teamIds: [...(dto.teamIds ?? [])],
            teams: (dto.teams ?? []).map(team => ({ id: team.id, name: team.name }))
        };
    }
}
