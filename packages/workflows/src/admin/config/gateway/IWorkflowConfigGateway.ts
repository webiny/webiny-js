import type { AiToolDto } from "~/admin/editor/gateway/dto.js";
import type { AutomationDefinitionDto } from "~/admin/editor/gateway/dto.js";
import type { EditorStepTypeDto } from "~/admin/editor/gateway/dto.js";
import type { WorkflowUserListDto } from "~/admin/editor/gateway/dto.js";
import type { AiModel } from "~/admin/editor/domain/types.js";
import type { NotificationTransport } from "~/admin/editor/domain/types.js";
import type { WorkflowTeamList } from "~/admin/editor/domain/types.js";

export interface ListTeamsParams {
    search: string | null;
    ids: string[] | null;
    limit: number | null;
}

export interface ListUsersParams {
    search: string | null;
    ids: string[] | null;
    teamIds: string[] | null;
    limit: number | null;
}

export interface IWorkflowConfigGateway {
    listStepTypes(): Promise<EditorStepTypeDto[]>;
    listAutomationDefinitions(): Promise<AutomationDefinitionDto[]>;
    listNotificationTransports(): Promise<NotificationTransport[]>;
    listTeams(params: ListTeamsParams): Promise<WorkflowTeamList>;
    listUsers(params: ListUsersParams): Promise<WorkflowUserListDto>;
    listAiModels(): Promise<AiModel[]>;
    listAiTools(): Promise<AiToolDto[]>;
}
