import type { RuleIssue } from "~/admin/editor/model/rules/RuleIssue.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { RuleErrorVm } from "./abstractions.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { RuleFieldMessages } from "../stepForm/renderers/routingRules/RuleFieldMessages.js";

export interface RuleLinesParams {
    ruleIds: string[];
    issues: RuleIssue[];
    errors: RuleErrorVm[];
}

export class RuleIssues {
    private static readonly PREFIX = "config.assignment.rules.";

    public static errorField(field: string): RuleIssue["field"] | null {
        if (!field.startsWith(RuleIssues.PREFIX)) {
            return null;
        }
        const path = field.slice(RuleIssues.PREFIX.length);
        if (path === "target" || path.startsWith("target.")) {
            return "target";
        }
        if (path === "conditions.requesterUserId") {
            return "requesterUser";
        }
        if (path === "conditions.requesterTeamId") {
            return "requesterTeam";
        }
        if (path === "conditions.folder" || path.startsWith("conditions.folder.")) {
            return "folder";
        }
        return null;
    }

    public static fieldJson(rule: RuleValue, field: RuleIssue["field"]): string {
        if (field === "requesterUser") {
            return JSON.stringify(rule.requesterUserId);
        }
        if (field === "requesterTeam") {
            return JSON.stringify(rule.requesterTeamId);
        }
        if (field === "folder") {
            return JSON.stringify(rule.folder);
        }
        return JSON.stringify(rule.target);
    }

    public static countErrors(errors: RuleErrorVm[], issues: RuleIssue[]): number {
        const keys = new Set<string>();
        for (const error of errors) {
            keys.add(`${error.ruleId}:${error.field}`);
        }
        for (const issue of issues) {
            if (issue.kind === "error") {
                keys.add(`${issue.ruleId}:${issue.field}`);
            }
        }
        return keys.size;
    }

    public static dropOverridden(issues: RuleIssue[], errors: RuleErrorVm[]): RuleIssue[] {
        if (errors.length === 0) {
            return issues;
        }
        return issues.filter(issue => {
            if (issue.kind !== "error") {
                return true;
            }
            return !errors.some(error => {
                return error.ruleId === issue.ruleId && error.field === issue.field;
            });
        });
    }

    public static lines(params: RuleLinesParams): StepWarningLine[] {
        const lines: StepWarningLine[] = [];
        for (const [index, ruleId] of params.ruleIds.entries()) {
            const prefix = `Rule ${index + 1}: `;
            for (const error of params.errors) {
                if (error.ruleId === ruleId) {
                    lines.push({ text: `${prefix}${error.message}`, severity: "error", ruleId });
                }
            }
            const ruleIssues = params.issues.filter(issue => issue.ruleId === ruleId);
            const ordered = [
                ...ruleIssues.filter(issue => issue.kind === "error"),
                ...ruleIssues.filter(issue => issue.kind === "warning")
            ];
            for (const issue of ordered) {
                lines.push({ text: `${prefix}${issue.message}`, severity: issue.kind, ruleId });
            }
        }
        return lines;
    }

    public static fieldMessages(issues: RuleIssue[], errors: RuleErrorVm[]): RuleFieldMessages {
        const target = RuleIssues.getFieldMessage("target", issues, errors);
        const requesterUser = RuleIssues.getFieldMessage("requesterUser", issues, errors);
        const requesterTeam = RuleIssues.getFieldMessage("requesterTeam", issues, errors);
        const folder = RuleIssues.getFieldMessage("folder", issues, errors);
        const warnings = issues
            .filter(issue => issue.kind === "warning")
            .map(issue => issue.message);
        const hasError =
            target !== null || requesterUser !== null || requesterTeam !== null || folder !== null;

        return { target, requesterUser, requesterTeam, folder, hasError, warnings };
    }

    private static getFieldMessage(
        field: RuleIssue["field"],
        issues: RuleIssue[],
        errors: RuleErrorVm[]
    ): string | null {
        const serverError = errors.find(error => error.field === field);
        if (serverError !== undefined) {
            return serverError.message;
        }
        const liveError = issues.find(issue => issue.kind === "error" && issue.field === field);
        if (liveError !== undefined) {
            return liveError.message;
        }
        return null;
    }
}
