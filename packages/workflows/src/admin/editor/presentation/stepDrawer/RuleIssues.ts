import type { RuleIssue } from "~/admin/editor/model/rules/RuleIssue.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { RuleErrorVm } from "./abstractions.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { RuleFieldMessages } from "../stepForm/renderers/routingRules/RuleFieldMessages.js";

export class RuleIssues {
    private static readonly PREFIX = "config.assignment.rules.";

    private constructor(
        private readonly issues: RuleIssue[],
        private readonly errors: RuleErrorVm[]
    ) {}

    public static of(issues: RuleIssue[], errors: RuleErrorVm[]): RuleIssues {
        return new RuleIssues(issues, errors);
    }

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

    public countErrors(): number {
        const keys = new Set<string>();
        for (const error of this.errors) {
            keys.add(`${error.ruleId}:${error.field}`);
        }
        for (const issue of this.issues) {
            if (issue.kind === "error") {
                keys.add(`${issue.ruleId}:${issue.field}`);
            }
        }
        return keys.size;
    }

    public withoutOverridden(): RuleIssue[] {
        const errors = this.errors;
        if (errors.length === 0) {
            return this.issues;
        }
        return this.issues.filter(issue => {
            if (issue.kind !== "error") {
                return true;
            }
            return !errors.some(error => {
                return error.ruleId === issue.ruleId && error.field === issue.field;
            });
        });
    }

    public lines(ruleIds: string[]): StepWarningLine[] {
        const lines: StepWarningLine[] = [];
        for (const [index, ruleId] of ruleIds.entries()) {
            const prefix = `Rule ${index + 1}: `;
            for (const error of this.errors) {
                if (error.ruleId === ruleId) {
                    lines.push({ text: `${prefix}${error.message}`, severity: "error", ruleId });
                }
            }
            const ruleIssues = this.issues.filter(issue => issue.ruleId === ruleId);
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

    public fieldMessages(): RuleFieldMessages {
        const target = this.getFieldMessage("target");
        const requesterUser = this.getFieldMessage("requesterUser");
        const requesterTeam = this.getFieldMessage("requesterTeam");
        const folder = this.getFieldMessage("folder");
        const warnings = this.issues
            .filter(issue => issue.kind === "warning")
            .map(issue => issue.message);
        const hasError =
            target !== null || requesterUser !== null || requesterTeam !== null || folder !== null;

        return { target, requesterUser, requesterTeam, folder, hasError, warnings };
    }

    private getFieldMessage(field: RuleIssue["field"]): string | null {
        const serverError = this.errors.find(error => error.field === field);
        if (serverError !== undefined) {
            return serverError.message;
        }
        const liveError = this.issues.find(
            issue => issue.kind === "error" && issue.field === field
        );
        if (liveError !== undefined) {
            return liveError.message;
        }
        return null;
    }
}
