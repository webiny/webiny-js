export interface StepWarningLine {
    text: string;
    severity: "error" | "warning";
    ruleId?: string;
}
