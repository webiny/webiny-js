export interface RuleIssue {
    ruleId: string;
    index: number;
    kind: "error" | "warning";
    field: "target" | "requesterUser" | "requesterTeam" | "folder";
    message: string;
}
