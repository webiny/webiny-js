import { AccessControlRuleMatcher } from "./abstractions.js";
import { RuleEvaluator } from "./abstractions.js";

class AccessControlRuleEvaluatorImpl implements RuleEvaluator.Interface {
    constructor(private matcher: AccessControlRuleMatcher.Interface) {}

    canEvaluate(rule: RuleEvaluator.Rule): boolean {
        return rule.type === "accessControl";
    }

    evaluate(rule: RuleEvaluator.Rule): boolean {
        return this.matcher.matches(rule);
    }
}

export const AccessControlRuleEvaluator = RuleEvaluator.createImplementation({
    implementation: AccessControlRuleEvaluatorImpl,
    dependencies: [AccessControlRuleMatcher]
});
