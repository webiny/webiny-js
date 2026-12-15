import type { RuleIssue } from "~/admin/editor/model/rules/RuleIssue.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { RuleErrorVm } from "./abstractions.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { RuleFieldMessages } from "../stepForm/renderers/routingRules/RuleFieldMessages.js";

export interface RuleLinesParams {
    // The ids of the form's rules in order; the position gives the number of `Rule {n}: `.
    ruleIds: string[];
    // The live issues (already without the ones a server error replaced) and the server errors.
    issues: RuleIssue[];
    errors: RuleErrorVm[];
}

export class RuleIssues {
    private static readonly PREFIX = "config.assignment.rules.";

    /*
     * The rule field a normalised server field (the index already dropped, R303) belongs to: `target`,
     * `requesterUser`, `requesterTeam` or `folder`; null for the card itself (`id`, the rule as a whole)
     * and for a path the editor has no control for (an unknown condition). Pure.
     */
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

    // The JSON of the rule field a rule error shows under; compared later to see if the field was edited.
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

    /*
     * The error messages the rule cards show: per rule and field one message, the server error if
     * there is one, else the live error issue (the merge `RuleIssues.fieldMessages` does). Warnings never
     * count. Pure.
     */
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

    /*
     * A server error on a rule replaces the live error of the same rule and field (R303), so the message
     * is shown once. Live warnings are never replaced. Pure.
     */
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

    /*
     * The `Rule {n}: {message}` lines of the drawer's warnings block (R312): for each rule in order its
     * server errors (severity `error`), then its live issues (the issue's own severity). Every line
     * carries its rule's id. A rule that is not in the list gives no line. Pure.
     */
    public static lines(params: RuleLinesParams): StepWarningLine[] {
        const lines: StepWarningLine[] = [];
        for (const [index, ruleId] of params.ruleIds.entries()) {
            const prefix = `Rule ${index + 1}: `;
            for (const error of params.errors) {
                if (error.ruleId === ruleId) {
                    lines.push({ text: `${prefix}${error.message}`, severity: "error", ruleId });
                }
            }
            // Errors before warnings within a rule, the same order as the card.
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

    /*
     * The messages of one rule card (R299, R303): per field the server error if there is one, else the
     * live error issue, so a server error replaces the live message and never doubles it; the warnings
     * in order; and whether the rule holds an error at all.
     */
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
