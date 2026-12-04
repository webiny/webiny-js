import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { EditorWorkflow } from "~/editor/domain/types.js";
import type { RoutingInspection } from "~/editor/domain/types.js";
import type { WorkflowModelPage } from "~/editor/domain/types.js";
import { WorkflowEditorGateway } from "~/editor/gateway/abstractions.js";
import { mapEditorWorkflow } from "~/editor/gateway/mapEditorWorkflow.js";
import { mapRoutingInspection } from "~/editor/gateway/mapRoutingInspection.js";
import { mapWorkflowModelPage } from "~/editor/gateway/mapWorkflowModelPage.js";
import type { DeleteWorkflowUseCase } from "~/editor/useCases/deleteWorkflow/abstractions.js";
import type { FolderExistsUseCase } from "~/editor/useCases/folderExists/abstractions.js";
import type { GetWorkflowUseCase } from "~/editor/useCases/getWorkflow/abstractions.js";
import type { InspectRoutingUseCase } from "~/editor/useCases/inspectRouting/abstractions.js";
import type { ListWorkflowModelsUseCase } from "~/editor/useCases/listWorkflowModels/abstractions.js";
import type { StoreWorkflowUseCase } from "~/editor/useCases/storeWorkflow/abstractions.js";
import { WorkflowEditorRepository as RepositoryAbstraction } from "./abstractions.js";

class WorkflowEditorRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: WorkflowEditorGateway.Interface) {}

    listModels(
        params: ListWorkflowModelsUseCase.Params
    ): RepositoryAbstraction.Return<WorkflowModelPage> {
        return this.call(async () => mapWorkflowModelPage(await this.gateway.listModels(params)));
    }

    getWorkflow(params: GetWorkflowUseCase.Params): RepositoryAbstraction.Return<EditorWorkflow> {
        return this.call(async () => mapEditorWorkflow(await this.gateway.getWorkflow(params)));
    }

    storeWorkflow(
        params: StoreWorkflowUseCase.Params
    ): RepositoryAbstraction.Return<EditorWorkflow> {
        return this.call(async () => mapEditorWorkflow(await this.gateway.storeWorkflow(params)));
    }

    deleteWorkflow(
        params: DeleteWorkflowUseCase.Params
    ): RepositoryAbstraction.Return<EditorWorkflow> {
        return this.call(async () => mapEditorWorkflow(await this.gateway.deleteWorkflow(params)));
    }

    inspectRouting(
        params: InspectRoutingUseCase.Params
    ): RepositoryAbstraction.Return<RoutingInspection> {
        return this.call(async () =>
            mapRoutingInspection(await this.gateway.inspectRouting(params))
        );
    }

    folderExists(params: FolderExistsUseCase.Params): RepositoryAbstraction.Return<boolean> {
        return this.call(() => this.gateway.folderExists(params));
    }

    // What the gateway throws is the failed `Result`, unchanged.
    private async call<T>(run: () => Promise<T>): RepositoryAbstraction.Return<T> {
        try {
            return Result.ok(await run());
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const WorkflowEditorRepository = RepositoryAbstraction.createImplementation({
    implementation: WorkflowEditorRepositoryImpl,
    dependencies: [WorkflowEditorGateway]
});
