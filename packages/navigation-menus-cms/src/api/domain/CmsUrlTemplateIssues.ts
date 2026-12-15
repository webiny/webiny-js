import type { NavigationSettingsField } from "@webiny/navigation-menus/api/contracts/index.js";
import type { UrlTemplateValidationOptions } from "@webiny/navigation-menus/api/contracts/index.js";
import { UrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";

/** The settings issues of one CMS URL template input. */
export class CmsUrlTemplateIssues {
    /** Template errors become `error` issues and template warnings `warning` issues for one input. */
    static collect(
        index: number,
        template: string,
        options: UrlTemplateValidationOptions
    ): NavigationSettingsField.Issue[] {
        const validation = UrlTemplate.validate(template, options);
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
}
