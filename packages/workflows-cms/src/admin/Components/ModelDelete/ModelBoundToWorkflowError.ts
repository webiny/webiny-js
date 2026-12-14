import { BaseError } from "@webiny/feature/admin";
import type { ModelBoundToWorkflowErrorData } from "~/shared/ModelBoundToWorkflowError.js";
import { MODEL_BOUND_TO_WORKFLOW_ERROR_CODE } from "~/shared/ModelBoundToWorkflowError.js";

/*
 * The server's refusal to delete a model a workflow uses (api-headless-cms-workflows). It arrives
 * as a `DomainError` with this code and data; the class gives it a type, and the augmentation
 * below adds it to the CMS delete use case's errors, so `error.is(code)` narrows to it.
 */
export class ModelBoundToWorkflowError extends BaseError<ModelBoundToWorkflowErrorData> {
    override readonly code = MODEL_BOUND_TO_WORKFLOW_ERROR_CODE;
}

declare module "@webiny/app-headless-cms/features/model/deleteModel/abstractions.js" {
    interface IDeleteModelErrors {
        boundToWorkflow: ModelBoundToWorkflowError;
    }
}
