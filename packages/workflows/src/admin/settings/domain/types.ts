export interface WorkflowExclusion {
    userId: string;
    reason: string | null;
    endsOn: string | null;
}

export interface WorkflowSettings {
    exclusions: WorkflowExclusion[];
}

export interface WorkflowSettingsUpdate {
    exclusions?: WorkflowExclusion[];
}
