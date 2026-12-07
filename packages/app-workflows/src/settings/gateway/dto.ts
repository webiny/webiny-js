// `WorkflowsExclusion` as selected, and `WorkflowsExclusionInput` as sent (R317).
export interface WorkflowExclusionDto {
    userId: string;
    reason: string | null;
    // The `DateTime` string as the server returned it, or the ISO UTC string sent.
    endsOn: string | null;
}

// `WorkflowsPublishingOverride` as selected, and `WorkflowsPublishingOverrideInput` as sent.
export interface WorkflowPublishingOverrideDto {
    userId: string;
    app: string;
    targets: string[];
}

// `WorkflowsSettings` as selected.
export interface WorkflowSettingsDto {
    exclusions: WorkflowExclusionDto[];
    // Absent from a server that does not know the field.
    publishingOverrides?: WorkflowPublishingOverrideDto[];
}

// `WorkflowsSettingsInput` as sent: only the fields the save carries.
export interface WorkflowSettingsInputDto {
    exclusions?: WorkflowExclusionDto[];
    publishingOverrides?: WorkflowPublishingOverrideDto[];
}
