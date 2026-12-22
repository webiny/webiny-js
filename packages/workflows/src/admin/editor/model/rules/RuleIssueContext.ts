import type { RuleReferences } from "./RuleReferences.js";

export interface RuleIssueContext {
    stepTeamIds: string[];
    references: RuleReferences;
}
