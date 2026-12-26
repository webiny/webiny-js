export interface WorkflowStepTypeInfo {
    type: string;
    title: string;
    available: boolean;
    unavailableReason: string | null;
    configSchema: Record<string, unknown> | null;
}

export interface AutomationDefinitionInfo {
    id: string;
    name: string;
    models: string[];
    settingsSchema: Record<string, unknown>;
    keySetting: string | null;
}

export interface WorkflowAiToolInfo {
    name: string;
    title: string;
    description: string;
    label: string;
    summary: string;
    changesContent: boolean;
}

export interface WorkflowListedUser {
    id: string;
    displayName: string;
    teamIds: string[];
}

export interface WorkflowUserList {
    users: WorkflowListedUser[];
    missingIds: string[];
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
