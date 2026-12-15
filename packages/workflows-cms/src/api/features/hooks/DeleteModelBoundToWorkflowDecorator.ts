import { Result } from "@webiny/feature/api";
import { DeleteModelUseCase } from "@webiny/api-headless-cms/features/contentModel/DeleteModel/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { AccessControl } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { ListWorkflowsUseCase } from "@webiny/workflows/api/features/workflow/ListWorkflows/index.js";
import { ModelBoundToWorkflowError } from "~/api/domain/errors.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

const BOUND_WORKFLOWS_LIMIT = 10;

class DeleteModelBoundToWorkflowDecoratorImpl implements DeleteModelUseCase.Interface {
    public constructor(
        private getModel: GetModelUseCase.Interface,
        private accessControl: AccessControl.Interface,
        private listWorkflows: ListWorkflowsUseCase.Interface,
        private decoratee: DeleteModelUseCase.Interface
    ) {}

    public async execute(modelId: string): DeleteModelUseCase.Return {
        const model = await this.getModel.execute(modelId);
        if (model.isFail()) {
            return this.decoratee.execute(modelId);
        }
        if (!(await this.accessControl.canAccessModel({ model: model.value, rwd: "d" }))) {
            return this.decoratee.execute(modelId);
        }

        const workflows = await this.listWorkflows.execute({
            where: { models_in: [CmsNamespace.fromModelId(modelId).toString()] },
            limit: BOUND_WORKFLOWS_LIMIT
        });
        if (workflows.isFail()) {
            return Result.fail(workflows.error);
        }
        if (workflows.value.items.length > 0) {
            return Result.fail(
                new ModelBoundToWorkflowError({
                    modelId,
                    workflows: workflows.value.items.map(workflow => {
                        return { id: workflow.id, name: workflow.name };
                    })
                })
            );
        }
        return this.decoratee.execute(modelId);
    }
}

export const DeleteModelBoundToWorkflowDecorator = DeleteModelUseCase.createDecorator({
    decorator: DeleteModelBoundToWorkflowDecoratorImpl,
    dependencies: [GetModelUseCase, AccessControl, ListWorkflowsUseCase]
});
