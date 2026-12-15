import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { AppFolder } from "~/admin/editor/domain/types.js";
import type { EditorWorkflow } from "~/admin/editor/domain/types.js";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { WorkflowModelPage } from "~/admin/editor/domain/types.js";
import { WorkflowEditorGateway } from "~/admin/editor/gateway/abstractions.js";
import { mapEditorWorkflow } from "~/admin/editor/gateway/mapEditorWorkflow.js";
import { mapRoutingInspection } from "~/admin/editor/gateway/mapRoutingInspection.js";
import { mapWorkflowModelPage } from "~/admin/editor/gateway/mapWorkflowModelPage.js";
import type { DeleteWorkflowUseCase } from "~/admin/editor/useCases/deleteWorkflow/abstractions.js";
import type { FolderExistsUseCase } from "~/admin/editor/useCases/folderExists/abstractions.js";
import type { GetWorkflowUseCase } from "~/admin/editor/useCases/getWorkflow/abstractions.js";
import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import type { ListAppFoldersUseCase } from "~/admin/editor/useCases/listAppFolders/abstractions.js";
import type { ListWorkflowModelsUseCase } from "~/admin/editor/useCases/listWorkflowModels/abstractions.js";
import type { StoreWorkflowUseCase } from "~/admin/editor/useCases/storeWorkflow/abstractions.js";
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

    listFolders(params: ListAppFoldersUseCase.Params): RepositoryAbstraction.Return<AppFolder[]> {
        return this.call(() => this.gateway.listFolders(params));
    }

    // What the gateway throws is the failed `Result`, unchanged.
    private async call<T>(run: () => Promise<T>): RepositoryAbstraction.Return<T> {
        try {
            return Result.ok(await run());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const WorkflowEditorRepository = RepositoryAbstraction.createImplementation({
    implementation: WorkflowEditorRepositoryImpl,
    dependencies: [WorkflowEditorGateway]
});
