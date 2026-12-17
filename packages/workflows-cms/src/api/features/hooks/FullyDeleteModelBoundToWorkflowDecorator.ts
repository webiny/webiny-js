import { DeleteModelOperations } from "@webiny/api-headless-cms-tasks/graphql/deleteModel/abstractions.js";
import type { IDeleteCmsModelTask } from "@webiny/api-headless-cms-tasks/features/DeleteModelTask/types.js";
import type { IStoreValue } from "@webiny/api-headless-cms-tasks/features/DeleteModelTask/types.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { AccessControl } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { ListWorkflowsUseCase } from "@webiny/workflows/api/features/workflow/ListWorkflows/index.js";
import { ModelBoundToWorkflowError } from "~/api/domain/errors.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

const BOUND_WORKFLOWS_LIMIT = 10;

class FullyDeleteModelBoundToWorkflowDecoratorImpl implements DeleteModelOperations.Interface {
    public constructor(
        private getModel: GetModelUseCase.Interface,
        private accessControl: AccessControl.Interface,
        private listWorkflows: ListWorkflowsUseCase.Interface,
        private decoratee: DeleteModelOperations.Interface
    ) {}

    public listModelsBeingDeleted(): Promise<IStoreValue[]> {
        return this.decoratee.listModelsBeingDeleted();
    }

    public isModelBeingDeleted(modelId: string): Promise<boolean> {
        return this.decoratee.isModelBeingDeleted(modelId);
    }

    public async fullyDeleteModel(modelId: string): Promise<IDeleteCmsModelTask> {
        const model = await this.getModel.execute(modelId);
        if (model.isFail()) {
            return this.decoratee.fullyDeleteModel(modelId);
        }
        if (!(await this.accessControl.canAccessModel({ model: model.value, rwd: "d" }))) {
            return this.decoratee.fullyDeleteModel(modelId);
        }

        const workflows = await this.listWorkflows.execute({
            where: { models_in: [CmsNamespace.fromModelId(modelId).toString()] },
            limit: BOUND_WORKFLOWS_LIMIT
        });
        if (workflows.isFail()) {
            throw workflows.error;
        }
        if (workflows.value.items.length > 0) {
            throw new ModelBoundToWorkflowError({
                modelId,
                workflows: workflows.value.items.map(workflow => {
                    return { id: workflow.id, name: workflow.name };
                })
            });
        }
        return this.decoratee.fullyDeleteModel(modelId);
    }

    public cancelFullyDeleteModel(modelId: string): Promise<IDeleteCmsModelTask> {
        return this.decoratee.cancelFullyDeleteModel(modelId);
    }

    public getDeleteModelProgress(modelId: string): Promise<IDeleteCmsModelTask> {
        return this.decoratee.getDeleteModelProgress(modelId);
    }
}

export const FullyDeleteModelBoundToWorkflowDecorator = DeleteModelOperations.createDecorator({
    decorator: FullyDeleteModelBoundToWorkflowDecoratorImpl,
    dependencies: [GetModelUseCase, AccessControl, ListWorkflowsUseCase]
});
