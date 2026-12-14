// `WorkflowsExclusion` as selected, and `WorkflowsExclusionInput` as sent (R317).
export interface WorkflowExclusionDto {
    userId: string;
    reason: string | null;
    // The `DateTime` string as the server returned it, or the ISO UTC string sent.
    endsOn: string | null;
}

// `WorkflowsSettings` as selected.
export interface WorkflowSettingsDto {
    exclusions: WorkflowExclusionDto[];
}

// `WorkflowsSettingsInput` as sent: only the fields the save carries.
export interface WorkflowSettingsInputDto {
    exclusions?: WorkflowExclusionDto[];
}
