export interface WorkflowExclusion {
    userId: string;
    reason?: string;
    endsOn?: string;
}

export interface WorkflowSettings {
    exclusions: WorkflowExclusion[];
}

export interface WorkflowSettingsInput {
    exclusions?: WorkflowExclusion[];
}
