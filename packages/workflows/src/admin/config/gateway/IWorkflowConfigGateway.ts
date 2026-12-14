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
    // A lookup by id ignores `search`, `limit` and `teamIds` on the server (R286).
    ids: string[] | null;
    // Only users who are in any of these teams; `null` for every user.
    teamIds: string[] | null;
    limit: number | null;
}

/*
 * The configuration lookups on the shared `workflows` root. One implementation serves every app.
 * Every method returns the envelope's data and throws only `GatewayError`: for an envelope with an
 * error or without data (R346), and for a failure of the client. The repository turns it into a
 * failed `Result`.
 */
export interface IWorkflowConfigGateway {
    listStepTypes(): Promise<EditorStepTypeDto[]>;
    listAutomationDefinitions(): Promise<AutomationDefinitionDto[]>;
    listNotificationTransports(): Promise<NotificationTransport[]>;
    listTeams(params: ListTeamsParams): Promise<WorkflowTeamList>;
    listUsers(params: ListUsersParams): Promise<WorkflowUserListDto>;
    listAiModels(): Promise<AiModel[]>;
    listAiTools(): Promise<AiToolDto[]>;
}
