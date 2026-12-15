import { WorkflowBeforeUpdateEventHandler } from "@webiny/workflows/api/features/workflow/StoreWorkflow/index.js";
import { WorkflowModelsBindingCheck } from "../WorkflowModelsBindingCheck/index.js";

/*
 * Throws `WorkflowValidationError`, which `StoreWorkflowUseCase` returns as a failed result.
 */
class DisallowUnpublishableModelsOnBeforeUpdateImpl
    implements WorkflowBeforeUpdateEventHandler.Interface
{
    public constructor(private bindingCheck: WorkflowModelsBindingCheck.Interface) {}

    public async handle(event: WorkflowBeforeUpdateEventHandler.Event): Promise<void> {
        await this.bindingCheck.check(event.payload.workflow.models);
    }
}

export const DisallowUnpublishableModelsOnBeforeUpdate =
    WorkflowBeforeUpdateEventHandler.createImplementation({
        implementation: DisallowUnpublishableModelsOnBeforeUpdateImpl,
        dependencies: [WorkflowModelsBindingCheck]
    });
