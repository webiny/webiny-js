export interface ModelDeleteWorkflowCopyParams {
    modelName: string;
    workflowName: string;
    canManage: boolean;
}

export interface ModelDeleteWorkflowCopy {
    title: string | null;
    body: string;
    showLink: boolean;
}
