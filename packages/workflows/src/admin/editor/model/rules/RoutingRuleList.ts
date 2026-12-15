import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { RulePatch } from "./RulePatch.js";
import type { RuleTargetValue } from "~/admin/editor/model/assignment/RuleTargetValue.js";
import type { RuleIssue } from "./RuleIssue.js";
import type { RuleIssueContext } from "./RuleIssueContext.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import { ReviewConfig } from "../ReviewConfig.js";
import { toJS } from "mobx";

export class RoutingRuleList {
    private static readonly NO_TARGET = "Choose who this rule assigns to.";

    private static readonly USER_DELETED = "The assigned user was deleted.";

    private static readonly TEAM_DELETED = "The team was deleted.";

    private static readonly FOLDER_DELETED = "The folder no longer exists.";

    public static add(rules: RuleValue[], rule: RuleValue): RuleValue[] {
        return [...rules, rule];
    }

    public static update(rules: RuleValue[], ruleId: string, patch: RulePatch): RuleValue[] {
        return rules.map(rule => {
            if (rule.id !== ruleId) {
                return rule;
            }
            return RoutingRuleList.applyPatch(rule, patch);
        });
    }

    public static remove(rules: RuleValue[], ruleId: string): RuleValue[] {
        return rules.filter(rule => rule.id !== ruleId);
    }

    public static move(rules: RuleValue[], from: number, to: number): RuleValue[] {
        const last = rules.length - 1;
        if (!Number.isInteger(from) || !Number.isInteger(to)) {
            return rules;
        }
        if (from === to || from < 0 || to < 0 || from > last || to > last) {
            return rules;
        }

        const next = [...rules];
        const moved = next.splice(from, 1);
        next.splice(to, 0, ...moved);
        return next;
    }

    public static issues(rules: RuleValue[], context: RuleIssueContext): RuleIssue[] {
        const issues: RuleIssue[] = [];
        rules.forEach((rule, index) => {
            const ruleIssues = RoutingRuleList.getIssuesOfRule(rule, index, context);
            issues.push(...ruleIssues);
        });
        return issues;
    }

    public static ruleIds(step: EditorStep): string[] {
        if (step.type !== REVIEW_STEP_TYPE) {
            return [];
        }
        const assignment = ReviewConfig.read(step.config).assignment;
        if (assignment === null || !Array.isArray(assignment.rules)) {
            return [];
        }
        const ids: string[] = [];
        for (const rule of assignment.rules) {
            const id = RoutingRuleList.isRecord(rule) ? rule.id : undefined;
            ids.push(typeof id === "string" ? id : "");
        }
        return ids;
    }

    public static read(value: unknown): RuleValue[] {
        if (!Array.isArray(value)) {
            return [];
        }
        const rules: RuleValue[] = toJS(value);
        return rules;
    }

    private static applyPatch(rule: RuleValue, patch: RulePatch): RuleValue {
        const next: RuleValue = { ...rule };
        if (patch.requesterUserId !== undefined) {
            next.requesterUserId = patch.requesterUserId;
        }
        if (patch.requesterTeamId !== undefined) {
            next.requesterTeamId = patch.requesterTeamId;
        }
        if (patch.folder !== undefined) {
            next.folder = patch.folder;
        }
        if (patch.target !== undefined) {
            next.target = patch.target;
            const preserved = { ...rule.preserved };
            delete preserved.target;
            next.preserved = preserved;
        }
        return next;
    }

    private static getUserTargetMessage(
        target: RuleTargetValue,
        context: RuleIssueContext
    ): string | null {
        const reference = context.references.users.get(target.id);
        if (reference === undefined) {
            return null;
        }
        if (reference.state === "deleted") {
            return RoutingRuleList.USER_DELETED;
        }
        const teamIds = context.references.userTeamIds.get(target.id);
        if (teamIds === undefined) {
            return null;
        }
        const isMember = teamIds.some(id => context.stepTeamIds.includes(id));
        if (isMember) {
            return null;
        }
        return `${reference.label} is no longer in the reviewing teams.`;
    }

    private static getTeamTargetMessage(
        target: RuleTargetValue,
        context: RuleIssueContext
    ): string | null {
        const reference = context.references.teams.get(target.id);
        if (reference !== undefined && reference.state === "deleted") {
            return RoutingRuleList.TEAM_DELETED;
        }
        if (context.stepTeamIds.includes(target.id)) {
            return null;
        }
        if (reference === undefined) {
            return null;
        }
        return `${reference.label} is not a reviewing team.`;
    }

    private static getTargetMessage(rule: RuleValue, context: RuleIssueContext): string | null {
        const target = rule.target;
        if (target === null) {
            return RoutingRuleList.NO_TARGET;
        }
        if (target.type === "user") {
            return RoutingRuleList.getUserTargetMessage(target, context);
        }
        return RoutingRuleList.getTeamTargetMessage(target, context);
    }

    private static createIssue(
        rule: RuleValue,
        index: number,
        kind: RuleIssue["kind"],
        field: RuleIssue["field"],
        message: string
    ): RuleIssue {
        return { ruleId: rule.id, index, kind, field, message };
    }

    private static getIssuesOfRule(
        rule: RuleValue,
        index: number,
        context: RuleIssueContext
    ): RuleIssue[] {
        const issues: RuleIssue[] = [];

        const targetMessage = RoutingRuleList.getTargetMessage(rule, context);
        if (targetMessage !== null) {
            const targetIssue = RoutingRuleList.createIssue(
                rule,
                index,
                "error",
                "target",
                targetMessage
            );
            issues.push(targetIssue);
        }

        if (rule.requesterTeamId !== null) {
            const team = context.references.teams.get(rule.requesterTeamId);
            if (team !== undefined && team.state === "deleted") {
                const teamIssue = RoutingRuleList.createIssue(
                    rule,
                    index,
                    "warning",
                    "requesterTeam",
                    RoutingRuleList.TEAM_DELETED
                );
                issues.push(teamIssue);
            }
        }

        if (rule.folder !== null) {
            const folder = context.references.folders.get(rule.folder.id);
            if (folder !== undefined && folder.state === "deleted") {
                const folderIssue = RoutingRuleList.createIssue(
                    rule,
                    index,
                    "warning",
                    "folder",
                    RoutingRuleList.FOLDER_DELETED
                );
                issues.push(folderIssue);
            }
        }

        return issues;
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
