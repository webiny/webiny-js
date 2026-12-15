import type { IFieldVM } from "@webiny/app-admin";
import type { LayoutNodeVM } from "@webiny/app-admin";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { FormModel } from "@webiny/app-admin";

// What an object field adds to a field: its children, or its list items' children.
interface ObjectFieldItemLike {
    fields: IFieldVM[];
}

interface ObjectFieldLike extends IFieldVM {
    fields?: IFieldVM[];
    items?: ObjectFieldItemLike[];
}

export class StepDrawerLayout {
    // The routing rules field: its errors are counted per rule message (`RuleIssues.countErrors`), not as one field.
    private static readonly RULES_FIELD_NAME = "assignment.rules";

    private static readonly SETTINGS_PREFIX = "config.settings.";

    private static readonly TEAMS_PREFIX = "config.teams.";

    private static readonly RULES_FIELD = "config.assignment.rules";

    private static readonly CONFIG_FIELDS: Record<string, string> = {
        "config.teams": "teams",
        "config.automationId": "automationId",
        "config.instructions": "instructions",
        "config.model": "model",
        "config.tools": "tools",
        "config.assignment.strategy": "assignment.strategy",
        "config.assignment.allowManualPick": "assignment.allowManualPick"
    };

    private static readonly STEP_FIELDS = new Set(["title", "color", "notifications"]);

    /*
     * The invalid fields of a layout (the routing rules field aside), nested object fields and tabs included (B23): the error count of
     * a step drawer tab. The same fields the form model's own `hasErrors` of a tab looks at.
     */
    public static countErrors(layout: LayoutNodeVM[]): number {
        let count = 0;
        for (const node of layout) {
            if (node.type === "row") {
                for (const field of node.fields) {
                    count += StepDrawerLayout.countFieldErrors(field);
                }
            } else if (node.type === "tabs") {
                for (const tab of node.tabs) {
                    count += StepDrawerLayout.countErrors(tab.layout);
                }
            }
        }
        return count;
    }

    /*
     * The step's own warning lines that mark no field (e.g. `Legal has no members.`), for the alerts at
     * the end of the Assignment tab. A rule's lines (they carry a `ruleId`) show in their rule card, and
     * an `error` line never shows as a warning. Pure.
     */
    public static levelWarnings(lines: StepWarningLine[]): string[] {
        return lines
            .filter(line => line.severity === "warning" && line.ruleId === undefined)
            .map(line => line.text);
    }

    /*
     * The id of the tab the form has open, or null when the form has no tabs (an Automation or AI
     * step, a read-only step). The drawer view reads it inside its reactive component, so it follows
     * the form's tab changes (a click, or `focusField` activating the tab of an error).
     */
    public static activeTabId(form: FormModel.FormVM | null): string | null {
        if (form === null) {
            return null;
        }
        for (const node of form.layout) {
            if (node.type === "tabs") {
                return node.activeTabId;
            }
        }
        return null;
    }

    /*
     * The form field a step error's `field` (R267, R288) belongs to, or null when the forms have none
     * (`id`, `type`, `config.settings` itself, another zod path, `config.assignment` itself, an empty
     * field): the drawer then shows the message at the top. Every rule field maps to `assignment.rules`,
     * the field that carries the Assignment tab's error mark; the rule and its field come from
     * `RuleIssues.errorField` and the error's `ruleId` (R303).
     */
    public static formFieldPath(field: string | null): string | null {
        if (field === null) {
            return null;
        }
        if (StepDrawerLayout.STEP_FIELDS.has(field)) {
            return field;
        }
        // A zod issue of a review config path, e.g. `config.teams.0` (R267).
        if (field.startsWith(StepDrawerLayout.TEAMS_PREFIX)) {
            return "teams";
        }
        if (field.startsWith(StepDrawerLayout.SETTINGS_PREFIX)) {
            return `settings.${field.slice(StepDrawerLayout.SETTINGS_PREFIX.length)}`;
        }
        if (
            field === StepDrawerLayout.RULES_FIELD ||
            field.startsWith(`${StepDrawerLayout.RULES_FIELD}.`)
        ) {
            return "assignment.rules";
        }
        return StepDrawerLayout.CONFIG_FIELDS[field] ?? null;
    }

    private static countFieldErrors(field: ObjectFieldLike): number {
        if (field.qualifiedName === StepDrawerLayout.RULES_FIELD_NAME) {
            return 0;
        }
        let count = 0;
        if (field.validation.isValid === false) {
            count += 1;
        }
        if (field.type !== "object") {
            return count;
        }
        for (const child of field.fields ?? []) {
            count += StepDrawerLayout.countFieldErrors(child);
        }
        for (const item of field.items ?? []) {
            for (const child of item.fields) {
                count += StepDrawerLayout.countFieldErrors(child);
            }
        }
        return count;
    }
}
