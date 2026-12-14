import type { NavigationSettingsField } from "@webiny/navigation-menus/api/contracts/index.js";
import type { UrlTemplateValidationOptions } from "@webiny/navigation-menus/api/contracts/index.js";
import { validateUrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";

/** Template errors become `error` issues and template warnings `warning` issues for one input. */
export function cmsUrlTemplateIssues(
    index: number,
    template: string,
    options: UrlTemplateValidationOptions
): NavigationSettingsField.Issue[] {
    const validation = validateUrlTemplate(template, options);
    return [
        ...validation.errors.map(message => ({
            index,
            severity: "error" as const,
            code: "invalidTemplate",
            message
        })),
        ...validation.warnings.map(warning => ({
            index,
            severity: "warning" as const,
            code: warning.code,
            message: warning.message
        }))
    ];
}
