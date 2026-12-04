import { BaseError } from "@webiny/feature/admin";
import type { ModelBoundToWorkflowErrorData } from "./ModelBoundToWorkflowErrorData.js";

/*
 * The server's refusal to delete a model a workflow uses (api-headless-cms-workflows). It arrives
 * as a `GatewayError` with this code and data; the class gives it a type, and the augmentation
 * below adds it to the CMS delete use case's errors, so `error.is(code)` narrows to it.
 */
export class ModelBoundToWorkflowError extends BaseError<ModelBoundToWorkflowErrorData> {
    override readonly code = "Workflows/Model/BoundToWorkflow" as const;
}

declare module "@webiny/app-headless-cms/features/model/deleteModel/abstractions.js" {
    interface IDeleteModelErrors {
        boundToWorkflow: ModelBoundToWorkflowError;
    }
}
