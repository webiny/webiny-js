import type { RoutingRuleConditions } from "~/api/domain/workflow/types.js";
import type { RoutingCondition, RoutingRuleFacts, RoutingRuleLocalFacts } from "./types.js";

export class RoutingConditionsCheck {
    private constructor(private readonly conditions: RoutingRuleConditions) {}

    static of(conditions: RoutingRuleConditions): RoutingConditionsCheck {
        return new RoutingConditionsCheck(conditions);
    }

    // Whether the conditions that need no lookup hold: the requester, the model and the folder
    // type (a folder condition needs a target folder of the same type). Checked first, so a rule
    // that fails here never reads the requester's teams or the folder chain.
    matchesLocal(facts: RoutingRuleLocalFacts): boolean {
        if (!this.matchesRequesterUser(facts)) {
            return false;
        }
        if (this.conditions.modelId && this.conditions.modelId !== facts.modelId) {
            return false;
        }
        return this.matchesFolderType(facts);
    }

    // Whether every condition of a rule holds. A rule without conditions matches. Each condition is
    // decided by its own predicate, which `failed` shares, so both always agree.
    matches(facts: RoutingRuleFacts): boolean {
        return (
            this.matchesLocal(facts) &&
            this.matchesRequesterTeam(facts) &&
            this.matchesFolder(facts)
        );
    }

    // The conditions of a rule that do not hold, in the order requester, requester's team, folder.
    // The facts must carry the requester's teams and the folder chain. A failed `modelId`
    // condition names nothing here: it fails the rule but the editor has no such condition.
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

    // The target can match a rule's folder condition at all only with a target folder of the same
    // type, so a target in the root matches no folder condition.
    private matchesFolderType(facts: RoutingRuleLocalFacts): boolean {
        const { folder } = this.conditions;
        if (!folder) {
            return true;
        }
        return !!facts.folder && folder.type === facts.folder.type;
    }

    // The target folder must be of the rule folder's type; then the rule folder must be the target
    // folder or, with `includeDescendants`, one of its ancestors.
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
