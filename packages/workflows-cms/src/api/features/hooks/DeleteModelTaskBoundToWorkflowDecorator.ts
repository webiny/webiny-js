import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { DELETE_MODEL_TASK } from "@webiny/api-headless-cms-tasks/constants.js";
import type { IDeleteModelTaskInput } from "@webiny/api-headless-cms-tasks/features/DeleteModelTask/types.js";
import { ListWorkflowsUseCase } from "@webiny/workflows/api/features/workflow/ListWorkflows/index.js";
import { ModelBoundToWorkflowError } from "~/api/domain/errors.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

const BOUND_WORKFLOWS_LIMIT = 10;

class DeleteModelTaskBoundToWorkflowDecoratorImpl implements TaskHandler.Interface {
    public constructor(
        private listWorkflows: ListWorkflowsUseCase.Interface,
        private decoratee: TaskHandler.Interface
    ) {}

    public get run(): TaskHandler.Interface["run"] {
        return async params => {
            if (params.definition.id === DELETE_MODEL_TASK) {
                const input: Partial<IDeleteModelTaskInput> = params.input;
                const modelId = String(input.modelId);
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
            }
            return this.decoratee.run(params);
        };
    }

    public get onBeforeTrigger(): TaskHandler.Interface["onBeforeTrigger"] {
        return this.decoratee.onBeforeTrigger?.bind(this.decoratee);
    }

    public get onDone(): TaskHandler.Interface["onDone"] {
        return this.decoratee.onDone?.bind(this.decoratee);
    }

    public get onError(): TaskHandler.Interface["onError"] {
        return this.decoratee.onError?.bind(this.decoratee);
    }

    public get onAbort(): TaskHandler.Interface["onAbort"] {
        return this.decoratee.onAbort?.bind(this.decoratee);
    }

    public get onMaxIterations(): TaskHandler.Interface["onMaxIterations"] {
        return this.decoratee.onMaxIterations?.bind(this.decoratee);
    }

    public get createInputValidation(): TaskHandler.Interface["createInputValidation"] {
        return this.decoratee.createInputValidation?.bind(this.decoratee);
    }
}

export const DeleteModelTaskBoundToWorkflowDecorator = TaskHandler.createDecorator({
    decorator: DeleteModelTaskBoundToWorkflowDecoratorImpl,
    dependencies: [ListWorkflowsUseCase]
});
