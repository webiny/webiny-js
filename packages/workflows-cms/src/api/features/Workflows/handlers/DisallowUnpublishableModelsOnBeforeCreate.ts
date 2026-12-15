import { WorkflowBeforeCreateEventHandler } from "@webiny/workflows/api/features/workflow/StoreWorkflow/index.js";
import { WorkflowModelsBindingCheck } from "../WorkflowModelsBindingCheck/index.js";

/*
 * Throws `WorkflowValidationError`, which `StoreWorkflowUseCase` returns as a failed result.
 */
class DisallowUnpublishableModelsOnBeforeCreateImpl
    implements WorkflowBeforeCreateEventHandler.Interface
{
    public constructor(private bindingCheck: WorkflowModelsBindingCheck.Interface) {}

    public async handle(event: WorkflowBeforeCreateEventHandler.Event): Promise<void> {
        await this.bindingCheck.check(event.payload.workflow.models);
    }
}

export const DisallowUnpublishableModelsOnBeforeCreate =
    WorkflowBeforeCreateEventHandler.createImplementation({
        implementation: DisallowUnpublishableModelsOnBeforeCreateImpl,
        dependencies: [WorkflowModelsBindingCheck]
    });
