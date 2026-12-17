import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { TestRoutingContext } from "./TestRoutingContext.js";
import type { TestRoutingResultVm } from "./TestRoutingResultVm.js";
import type { TestRoutingSkippedVm } from "./TestRoutingResultVm.js";
import type { RoutingTraceEntry } from "~/admin/editor/domain/types.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import { RoutingRuleDraft } from "~/admin/editor/model/rules/RoutingRuleDraft.js";
import type { TestRoutingRowVm } from "./TestRoutingResultVm.js";
import type { TestRoutingTag } from "./TestRoutingResultVm.js";
import type { RoutingCondition } from "~/admin/editor/domain/types.js";
import type { ReferenceLabel } from "~/admin/editor/model/rules/ReferenceLabel.js";
import type { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";
import type { TestRoutingInput } from "./TestRoutingInput.js";

export class TestRoutingResult {
    private static readonly TEAM_POOL = "Team pool";

    private static readonly NO_RULE_POOL = "No rule matched; waits in the team pool.";

    private static readonly ALL_SKIPPED = "Sent to team pool: all candidates were skipped.";

    private static readonly NOT_USED = "Not used: a rule chose the reviewer.";

    private static readonly NONE = "None: the step waits in the team pool.";

    private static readonly ALL_MATCH = "All conditions match.";

    private static readonly EARLIER_RULE = "An earlier rule matched.";

    private static readonly UNNAMED_CONDITION = "A condition on this rule does not match.";

    private static readonly UNKNOWN_ITEM = "Unknown item";

    private static readonly DELETED_TEAM = "Deleted team";

    private static readonly DELETED_USER = "Deleted user";

    public static compose(
        inspection: RoutingInspection,
        context: TestRoutingContext
    ): TestRoutingResultVm {
        const owner = inspection.owner;
        const ownerLabel = owner === null ? TestRoutingResult.TEAM_POOL : owner.displayName;
        const ownerIcon: TestRoutingResultVm["ownerIcon"] = owner === null ? "groups" : "person";

        return {
            ownerLabel,
            ownerIcon,
            reason: TestRoutingResult.composeReasonLine(inspection, context),
            trace: TestRoutingResult.composeTraceRows(inspection, context),
            strategyLine: TestRoutingResult.composeStrategyLine(inspection, context),
            skipped: TestRoutingResult.composeSkippedPeople(inspection, context)
        };
    }

    private static composeReasonLine(
        inspection: RoutingInspection,
        context: TestRoutingContext
    ): string {
        let position: number | null = null;
        if (inspection.ruleId !== null) {
            position = TestRoutingResult.getRulePosition(
                inspection.ruleId,
                inspection,
                context.rules
            );
        }

        const owner = inspection.owner;
        if (owner === null) {
            return TestRoutingResult.composePoolReason(inspection, position, context);
        }
        if (inspection.source === "roundRobin" || inspection.source === "leastLoaded") {
            return TestRoutingResult.composeStrategyChoice(
                inspection,
                owner.displayName,
                position,
                context
            );
        }
        if (position !== null) {
            return `Assigned by rule ${position}`;
        }
        return "";
    }

    private static composeSkippedPeople(
        inspection: RoutingInspection,
        context: TestRoutingContext
    ): TestRoutingSkippedVm[] {
        return inspection.skipped.map(person => {
            let name = TestRoutingResult.getInspectionUserName(person.userId, context);
            if (person.displayName !== null) {
                name = person.displayName;
            }

            return { name, reason: person.reason };
        });
    }

    private static composeStrategyLine(
        inspection: RoutingInspection,
        context: TestRoutingContext
    ): string {
        if (inspection.source === "rule") {
            return TestRoutingResult.NOT_USED;
        }
        if (inspection.strategy === "none") {
            return TestRoutingResult.NONE;
        }

        const owner = inspection.owner;
        if (owner === null) {
            const name = inspection.strategy === "roundRobin" ? "Round-robin" : "Least-loaded";
            return `${name}: no eligible candidate.`;
        }
        if (inspection.strategy === "leastLoaded") {
            return `Least-loaded chose ${owner.displayName}: fewest open reviews.`;
        }

        return TestRoutingResult.composeRotation(inspection, owner.id, owner.displayName, context);
    }

    private static composeTraceRows(
        inspection: RoutingInspection,
        context: TestRoutingContext
    ): TestRoutingRowVm[] {
        return inspection.trace.map((entry, index) =>
            TestRoutingResult.composeRow(entry, index, context)
        );
    }

    private static describeFailedConditions(
        failed: RoutingCondition[],
        rule: RuleValue,
        references: RuleReferences
    ): string {
        const parts: string[] = [];
        for (const condition of failed) {
            const part = TestRoutingResult.describeCondition(condition, rule, references);
            if (part !== null) {
                parts.push(part);
            }
        }
        if (parts.length === 0) {
            return "";
        }

        const sentence = parts.join(" and ");
        return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
    }

    private static getInspectionTeamName(teamId: string, context: TestRoutingContext): string {
        const looked = context.names.teams.get(teamId);
        if (looked !== undefined) {
            return looked;
        }
        const reference = context.references.teams.get(teamId);
        if (reference !== undefined) {
            return reference.label;
        }
        return TestRoutingResult.DELETED_TEAM;
    }

    private static getInspectionUserName(userId: string, context: TestRoutingContext): string {
        const looked = context.names.users.get(userId);
        if (looked !== undefined) {
            return looked;
        }
        const reference = context.references.users.get(userId);
        if (reference !== undefined) {
            return reference.label;
        }
        return TestRoutingResult.DELETED_USER;
    }

    private static getRulePosition(
        ruleId: string,
        inspection: RoutingInspection,
        rules: RuleValue[]
    ): number | null {
        const ruleIndex = rules.findIndex(rule => rule.id === ruleId);
        if (ruleIndex !== -1) {
            return ruleIndex + 1;
        }
        const traceIndex = inspection.trace.findIndex(entry => entry.ruleId === ruleId);
        if (traceIndex !== -1) {
            return traceIndex + 1;
        }
        return null;
    }

    public static signature(input: TestRoutingInput): string {
        return JSON.stringify([
            input.stepId,
            input.teams,
            input.strategy,
            input.allowManualPick,
            input.rules,
            input.requesterId,
            input.folderId
        ]);
    }

    private static composeNoRuleReason(context: TestRoutingContext): string {
        const teamIds = context.stepTeamIds;
        if (teamIds === undefined || teamIds.length !== 1) {
            return TestRoutingResult.NO_RULE_POOL;
        }
        const team = TestRoutingResult.getInspectionTeamName(teamIds[0], context);

        return `No rule matched; waits in the ${team} team pool.`;
    }

    private static composeStrategyChoice(
        inspection: RoutingInspection,
        ownerName: string,
        position: number | null,
        context: TestRoutingContext
    ): string {
        const verb = inspection.source === "roundRobin" ? "round-robin" : "least-loaded";
        const sentence = `${verb.charAt(0).toUpperCase()}${verb.slice(1)} chose ${ownerName}.`;
        if (inspection.narrowedTeamId === null || position === null) {
            return sentence;
        }
        const team = TestRoutingResult.getInspectionTeamName(inspection.narrowedTeamId, context);

        return `Rule ${position} narrowed it to the ${team} team; ${verb} chose ${ownerName}.`;
    }

    private static composePoolReason(
        inspection: RoutingInspection,
        position: number | null,
        context: TestRoutingContext
    ): string {
        if (inspection.strategy !== "none") {
            return TestRoutingResult.ALL_SKIPPED;
        }
        if (position === null) {
            return TestRoutingResult.composeNoRuleReason(context);
        }
        if (inspection.narrowedTeamId === null) {
            return `Assigned by rule ${position}`;
        }
        const team = TestRoutingResult.getInspectionTeamName(inspection.narrowedTeamId, context);

        return `Rule ${position} sent it to the ${team} team pool.`;
    }

    private static composeRotation(
        inspection: RoutingInspection,
        ownerId: string,
        ownerName: string,
        context: TestRoutingContext
    ): string {
        const names = inspection.candidateIds.map(id => {
            if (id === ownerId) {
                return ownerName;
            }
            return TestRoutingResult.getInspectionUserName(id, context);
        });
        if (names.length === 0) {
            names.push(ownerName);
        }
        let others = "";
        if (inspection.candidateCount > inspection.candidateIds.length) {
            others = " and others";
        }

        return `Round-robin across ${names.join(", ")}${others}: ${ownerName} is next in rotation.`;
    }

    private static getTag(entry: RoutingTraceEntry): TestRoutingTag {
        if (entry.outcome === "matched") {
            return "Matched";
        }
        if (entry.outcome === "notMatched") {
            return "Not matched";
        }
        return "Skipped";
    }

    private static getReason(
        entry: RoutingTraceEntry,
        rule: RuleValue | null,
        context: TestRoutingContext
    ): string {
        if (entry.outcome === "notEvaluated") {
            return TestRoutingResult.EARLIER_RULE;
        }
        if (entry.outcome === "matched") {
            return entry.reason === null ? TestRoutingResult.ALL_MATCH : entry.reason;
        }
        if (entry.outcome === "notMatched" && rule !== null) {
            const named = TestRoutingResult.describeFailedConditions(
                entry.failedConditions,
                rule,
                context.references
            );
            if (named !== "") {
                return named;
            }
        }
        return entry.reason === null ? TestRoutingResult.UNNAMED_CONDITION : entry.reason;
    }

    private static composeRow(
        entry: RoutingTraceEntry,
        index: number,
        context: TestRoutingContext
    ): TestRoutingRowVm {
        const ruleIndex = context.rules.findIndex(item => item.id === entry.ruleId);
        const rule = ruleIndex === -1 ? null : context.rules[ruleIndex];
        const position = ruleIndex === -1 ? index + 1 : ruleIndex + 1;

        let label = `Rule ${position}`;
        if (rule !== null) {
            const summary = RoutingRuleDraft.from(rule).describe(context.references);
            label = `Rule ${position}: ${summary}`;
        }

        return {
            ruleId: entry.ruleId,
            tag: TestRoutingResult.getTag(entry),
            label,
            reason: TestRoutingResult.getReason(entry, rule, context)
        };
    }

    private static getLabel(map: ReadonlyMap<string, ReferenceLabel>, id: string): string {
        const reference = map.get(id);
        return reference === undefined ? TestRoutingResult.UNKNOWN_ITEM : reference.label;
    }

    private static describeFolderCondition(
        rule: RuleValue,
        references: RuleReferences
    ): string | null {
        if (rule.folder === null) {
            return null;
        }
        const reference = references.folders.get(rule.folder.id);
        let path = TestRoutingResult.UNKNOWN_ITEM;
        if (reference !== undefined) {
            path = reference.label;
        }
        if (reference !== undefined && reference.state === "restricted") {
            path = "the restricted folder";
        }
        const subfolders = rule.folder.includeDescendants ? " or its subfolders" : "";

        return `content is not in ${path}${subfolders}`;
    }

    private static describeCondition(
        condition: RoutingCondition,
        rule: RuleValue,
        references: RuleReferences
    ): string | null {
        if (condition === "requesterUser" && rule.requesterUserId !== null) {
            const name = TestRoutingResult.getLabel(references.users, rule.requesterUserId);
            return `requester is not ${name}`;
        }
        if (condition === "requesterTeam" && rule.requesterTeamId !== null) {
            const name = TestRoutingResult.getLabel(references.teams, rule.requesterTeamId);
            return `requester is not in ${name}`;
        }
        if (condition === "folder") {
            return TestRoutingResult.describeFolderCondition(rule, references);
        }
        return null;
    }
}
