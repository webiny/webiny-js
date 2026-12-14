// The code of the refusal to delete a model a workflow uses (D41, D64, D134).
export const MODEL_BOUND_TO_WORKFLOW_ERROR_CODE = "Workflows/Model/BoundToWorkflow" as const;

export interface ModelBoundWorkflow {
    id: string;
    name: string;
}

// `data` of the `Workflows/Model/BoundToWorkflow` refusal.
export interface ModelBoundToWorkflowErrorData {
    modelId: string;
    workflows: ModelBoundWorkflow[];
}
