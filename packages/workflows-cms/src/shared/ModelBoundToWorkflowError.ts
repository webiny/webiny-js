export const MODEL_BOUND_TO_WORKFLOW_ERROR_CODE = "Workflows/Model/BoundToWorkflow" as const;

export interface ModelBoundWorkflow {
    id: string;
    name: string;
}

export interface ModelBoundToWorkflowErrorData {
    modelId: string;
    workflows: ModelBoundWorkflow[];
}
