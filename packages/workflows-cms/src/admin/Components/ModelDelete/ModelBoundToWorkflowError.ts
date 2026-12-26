import { BaseError } from "@webiny/feature/admin";
import type { ModelBoundToWorkflowErrorData } from "~/shared/ModelBoundToWorkflowError.js";
import { MODEL_BOUND_TO_WORKFLOW_ERROR_CODE } from "~/shared/ModelBoundToWorkflowError.js";

export class ModelBoundToWorkflowError extends BaseError<ModelBoundToWorkflowErrorData> {
    override readonly code = MODEL_BOUND_TO_WORKFLOW_ERROR_CODE;
}

declare module "@webiny/app-headless-cms/features/model/deleteModel/abstractions.js" {
    interface IDeleteModelErrors {
        boundToWorkflow: ModelBoundToWorkflowError;
    }
}
