import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { AiModel } from "~/editor/domain/types.js";
import type { AiTool } from "~/editor/domain/types.js";
import type { AutomationDefinition } from "~/editor/domain/types.js";
import type { EditorStepType } from "~/editor/domain/types.js";
import type { NotificationTransport } from "~/editor/domain/types.js";
import type { WorkflowTeamList } from "~/editor/domain/types.js";
import type { WorkflowUserList } from "~/editor/domain/types.js";
import type { ListWorkflowTeamsUseCase } from "~/config/useCases/listWorkflowTeams/abstractions.js";
import type { ListWorkflowUsersUseCase } from "~/config/useCases/listWorkflowUsers/abstractions.js";

export interface IWorkflowConfigRepositoryErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IWorkflowConfigRepositoryErrors[keyof IWorkflowConfigRepositoryErrors];

type RepositoryReturn<T> = Promise<Result<T, RepositoryError>>;

/*
 * The configuration lookups mapped to domain types, one repository for the config area (R343),
 * shared by its seven use cases. It caches nothing. A failure of the gateway is the failed
 * `Result`, the gateway's error wrapped in a `DomainError`.
 */
export interface IWorkflowConfigRepository {
    listStepTypes(): RepositoryReturn<EditorStepType[]>;
    listAutomationDefinitions(): RepositoryReturn<AutomationDefinition[]>;
    listNotificationTransports(): RepositoryReturn<NotificationTransport[]>;
    listTeams(params: ListWorkflowTeamsUseCase.Params): RepositoryReturn<WorkflowTeamList>;
    listUsers(params: ListWorkflowUsersUseCase.Params): RepositoryReturn<WorkflowUserList>;
    listAiModels(): RepositoryReturn<AiModel[]>;
    listAiTools(): RepositoryReturn<AiTool[]>;
}

export const WorkflowConfigRepository = createAbstraction<IWorkflowConfigRepository>(
    "Workflows/WorkflowConfigRepository"
);

export namespace WorkflowConfigRepository {
    export type Interface = IWorkflowConfigRepository;
    export type Error = RepositoryError;
    export type Return<T> = RepositoryReturn<T>;
}
