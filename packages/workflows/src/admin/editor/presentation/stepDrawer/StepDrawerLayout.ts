import type { IFieldVM } from "@webiny/app-admin";
import type { LayoutNodeVM } from "@webiny/app-admin";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { FormModel } from "@webiny/app-admin";

interface ObjectFieldItemLike {
    fields: IFieldVM[];
}

interface ObjectFieldLike extends IFieldVM {
    fields?: IFieldVM[];
    items?: ObjectFieldItemLike[];
}

export class StepDrawerLayout {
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

    public static levelWarnings(lines: StepWarningLine[]): string[] {
        return lines
            .filter(line => line.severity === "warning" && line.ruleId === undefined)
            .map(line => line.text);
    }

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

    public static formFieldPath(field: string | null): string | null {
        if (field === null) {
            return null;
        }
        if (StepDrawerLayout.STEP_FIELDS.has(field)) {
            return field;
        }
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
