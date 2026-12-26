import type { RoutingRuleTargetType } from "~/shared/workflow/RoutingRuleTargetType.js";

export interface RuleTargetValue {
    type: RoutingRuleTargetType;
    id: string;
}
