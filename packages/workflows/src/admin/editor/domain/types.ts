import type { JsonSchema } from "@webiny/app-admin/features/formModel/jsonSchema/JsonSchema.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";

export interface EditorActor {
    id: string;
    displayName: string;
}

export interface EditorStep {
    id: string;
    title: string;
    color: string;
    description: string | null;
    type: string;
    notificationIds: string[];
    config: unknown;
}

export interface EditorWorkflow {
    id: string;
    name: string;
    models: string[];
    steps: EditorStep[];
    createdOn: string;
    savedOn: string;
    createdBy: EditorActor;
    savedBy: EditorActor;
}

export interface EditorStepNotificationInput {
    id: string;
}

export interface EditorStepInput {
    id: string;
    title: string;
    color: string;
    description: string | null;
    type: string;
    notifications: EditorStepNotificationInput[];
    config: unknown;
}

export interface EditorWorkflowInput {
    id: string;
    name: string;
    models: string[];
    steps: EditorStepInput[];
}

export interface EditorStepType {
    type: string;
    title: string;
    available: boolean;
    unavailableReason: string | null;
    configSchema: JsonSchema | null;
}

export interface AutomationDefinition {
    id: string;
    name: string;
    models: string[];
    settingsSchema: JsonSchema | null;
    keySetting: string | null;
}

export interface NotificationTransport {
    id: string;
    title: string;
    description: string | null;
}

export interface WorkflowTeamSummary {
    id: string;
    name: string;
    memberCount: number;
}

export interface WorkflowTeamList {
    teams: WorkflowTeamSummary[];
    missingIds: string[];
}

export interface WorkflowUserTeam {
    id: string;
    name: string;
}

export interface WorkflowUserSummary {
    id: string;
    displayName: string;
    teamIds: string[];
    teams: WorkflowUserTeam[];
}

export interface WorkflowUserList {
    users: WorkflowUserSummary[];
    missingIds: string[];
}

export interface AiModel {
    id: string;
    name: string;
    providerId: string;
    providerName: string;
    description?: string;
}

export interface AiTool {
    name: string;
    label: string;
    summary: string;
    changesContent: boolean;
}

export interface WorkflowModelRowWorkflow {
    id: string;
    name: string;
    stepCount: number;
}

export interface WorkflowModelRow {
    model: string;
    modelId: string;
    name: string;
    workflow: WorkflowModelRowWorkflow | null;
}

export interface WorkflowModelPage {
    rows: WorkflowModelRow[];
    cursor: string | null;
    hasMoreItems: boolean;
}

export type RoutingCondition = "requesterUser" | "requesterTeam" | "folder";

export type RoutingTraceOutcome = "matched" | "notMatched" | "skipped" | "notEvaluated";

export type RoutingSource = "picked" | "rule" | "roundRobin" | "leastLoaded" | "pool";

export interface RoutingTraceEntry {
    ruleId: string;
    outcome: RoutingTraceOutcome;
    reason: string | null;
    failedConditions: RoutingCondition[];
}

export interface RoutingSkippedPerson {
    userId: string;
    displayName: string | null;
    reason: string;
}

export interface RoutingOwner {
    id: string;
    displayName: string;
}

export interface RoutingInspection {
    owner: RoutingOwner | null;
    source: RoutingSource;
    ruleId: string | null;
    strategy: RoutingStrategy;
    narrowedTeamId: string | null;
    candidateIds: string[];
    candidateCount: number;
    trace: RoutingTraceEntry[];
    skipped: RoutingSkippedPerson[];
}

export interface RoutingStepConfig {
    teams: string[];
    assignment: Record<string, unknown>;
}

export interface AppFolder {
    id: string;
    path: string;
}
