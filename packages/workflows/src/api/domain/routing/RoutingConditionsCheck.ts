import type { RoutingRuleConditions } from "~/api/domain/workflow/types.js";
import type { RoutingCondition } from "./types.js";
import type { RoutingRuleFacts } from "./types.js";
import type { RoutingRuleLocalFacts } from "./types.js";

export class RoutingConditionsCheck {
    private constructor(private readonly conditions: RoutingRuleConditions) {}

    static of(conditions: RoutingRuleConditions): RoutingConditionsCheck {
        return new RoutingConditionsCheck(conditions);
    }

    matchesLocal(facts: RoutingRuleLocalFacts): boolean {
        if (!this.matchesRequesterUser(facts)) {
            return false;
        }
        if (this.conditions.modelId && this.conditions.modelId !== facts.modelId) {
            return false;
        }
        return this.matchesFolderType(facts);
    }

    matches(facts: RoutingRuleFacts): boolean {
        return (
            this.matchesLocal(facts) &&
            this.matchesRequesterTeam(facts) &&
            this.matchesFolder(facts)
        );
    }

    failed(facts: RoutingRuleFacts): RoutingCondition[] {
        const failed: RoutingCondition[] = [];
        if (!this.matchesRequesterUser(facts)) {
            failed.push("requesterUser");
        }
        if (!this.matchesRequesterTeam(facts)) {
            failed.push("requesterTeam");
        }
        if (!this.matchesFolder(facts)) {
            failed.push("folder");
        }
        return failed;
    }

    private matchesRequesterUser(facts: RoutingRuleLocalFacts): boolean {
        const { requesterUserId } = this.conditions;
        return !requesterUserId || requesterUserId === facts.requesterId;
    }

    private matchesRequesterTeam(facts: RoutingRuleFacts): boolean {
        const { requesterTeamId } = this.conditions;
        return !requesterTeamId || facts.requesterTeamIds.includes(requesterTeamId);
    }

    private matchesFolderType(facts: RoutingRuleLocalFacts): boolean {
        const { folder } = this.conditions;
        if (!folder) {
            return true;
        }
        return !!facts.folder && folder.type === facts.folder.type;
    }

    private matchesFolder(facts: RoutingRuleFacts): boolean {
        const { folder } = this.conditions;
        if (!folder) {
            return true;
        }
        if (!this.matchesFolderType(facts) || !facts.folder) {
            return false;
        }
        if (folder.id === facts.folder.id) {
            return true;
        }
        return !!folder.includeDescendants && facts.folderChainIds.includes(folder.id);
    }
}
