import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WorkflowConfigGateway } from "~/config/gateway/abstractions.js";
import type { ListWorkflowTeamsUseCase } from "~/config/useCases/listWorkflowTeams/abstractions.js";
import type { ListWorkflowUsersUseCase } from "~/config/useCases/listWorkflowUsers/abstractions.js";
import type { AiModel } from "~/editor/domain/types.js";
import type { AiTool } from "~/editor/domain/types.js";
import type { AutomationDefinition } from "~/editor/domain/types.js";
import type { EditorStepType } from "~/editor/domain/types.js";
import type { NotificationTransport } from "~/editor/domain/types.js";
import type { WorkflowTeamList } from "~/editor/domain/types.js";
import type { WorkflowUserList } from "~/editor/domain/types.js";
import { mapAiTool } from "~/editor/gateway/mapAiTool.js";
import { mapAutomationDefinition } from "~/editor/gateway/mapAutomationDefinition.js";
import { mapEditorStepType } from "~/editor/gateway/mapEditorStepType.js";
import { mapWorkflowUserList } from "~/editor/gateway/mapWorkflowUserList.js";
import { WorkflowConfigRepository as RepositoryAbstraction } from "./abstractions.js";

/*
 * Maps the config gateway's DTOs to domain types. The transports, the team list and the AI models
 * have the same shape as their DTOs and pass as they are. What the gateway throws is the failed
 * `Result`, unchanged.
 */
class WorkflowConfigRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: WorkflowConfigGateway.Interface) {}

    public listStepTypes(): RepositoryAbstraction.Return<EditorStepType[]> {
        return this.call(async () => {
            const dtos = await this.gateway.listStepTypes();
            return dtos.map(mapEditorStepType);
        });
    }

    public listAutomationDefinitions(): RepositoryAbstraction.Return<AutomationDefinition[]> {
        return this.call(async () => {
            const dtos = await this.gateway.listAutomationDefinitions();
            return dtos.map(mapAutomationDefinition);
        });
    }

    public listNotificationTransports(): RepositoryAbstraction.Return<NotificationTransport[]> {
        return this.call(() => this.gateway.listNotificationTransports());
    }

    public listTeams(
        params: ListWorkflowTeamsUseCase.Params
    ): RepositoryAbstraction.Return<WorkflowTeamList> {
        return this.call(() => this.gateway.listTeams(params));
    }

    public listUsers(
        params: ListWorkflowUsersUseCase.Params
    ): RepositoryAbstraction.Return<WorkflowUserList> {
        return this.call(async () => {
            const dto = await this.gateway.listUsers(params);
            return mapWorkflowUserList(dto);
        });
    }

    public listAiModels(): RepositoryAbstraction.Return<AiModel[]> {
        return this.call(() => this.gateway.listAiModels());
    }

    public listAiTools(): RepositoryAbstraction.Return<AiTool[]> {
        return this.call(async () => {
            const dtos = await this.gateway.listAiTools();
            return dtos.map(mapAiTool);
        });
    }

    private async call<T>(run: () => Promise<T>): RepositoryAbstraction.Return<T> {
        try {
            return Result.ok(await run());
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const WorkflowConfigRepository = RepositoryAbstraction.createImplementation({
    implementation: WorkflowConfigRepositoryImpl,
    dependencies: [WorkflowConfigGateway]
});
