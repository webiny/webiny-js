import type { RoutingRuleTargetType } from "~/shared/workflow/RoutingRuleTargetType.js";

// Who a rule assigns to: a person or a reviewing team's pool.
export interface RuleTargetValue {
    type: RoutingRuleTargetType;
    id: string;
}
