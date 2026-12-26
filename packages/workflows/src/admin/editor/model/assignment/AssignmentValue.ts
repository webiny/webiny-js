import type { RuleValue } from "./RuleValue.js";
import type { UnreadRule } from "./UnreadRule.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";

export interface AssignmentValue {
    strategy: RoutingStrategy | null;
    allowManualPick: boolean;
    rules: RuleValue[];
    preserved: Record<string, unknown>;
    unreadRules?: UnreadRule[];
}
