export interface StepFieldError {
    field: string;
    message: string;
    ruleId: string | null;
}

export interface StepValidationErrors {
    stepId: string;
    errors: StepFieldError[];
}

export interface WorkflowDraftErrors {
    name: string | null;
    steps: string | null;
    stepErrors: StepValidationErrors[];
}
