export interface WorkflowExclusionDto {
    userId: string;
    reason: string | null;
    endsOn: string | null;
}

export interface WorkflowSettingsDto {
    exclusions: WorkflowExclusionDto[];
}

export interface WorkflowSettingsInputDto {
    exclusions?: WorkflowExclusionDto[];
}
