import type { NavigationSettingsFieldPreview } from "@webiny/navigation-menus/api/contracts/index.js";
import type { UrlTemplateValue } from "@webiny/navigation-menus/api/contracts/index.js";
import type { UrlTemplateWarning } from "@webiny/navigation-menus/api/contracts/index.js";
import { MenuUrlSafety } from "@webiny/navigation-menus/api/contracts/index.js";
import { UrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";

/** The preview of a CMS URL template. */
export class CmsUrlTemplatePreview {
    /** Renders a valid template for a preview; `warnings` come from its validation. */
    static render(
        template: string,
        values: Record<string, UrlTemplateValue>,
        warnings: UrlTemplateWarning[]
    ): NavigationSettingsFieldPreview {
        const render = UrlTemplate.render(template, values);

        if (render.reason === "missingValue" && render.key === "language") {
            return { reason: "noLanguage", errors: [], warnings };
        }
        if (render.reason) {
            return { reason: render.reason, placeholder: render.key, errors: [], warnings };
        }
        if (!render.url || !MenuUrlSafety.isSafe(render.url)) {
            return { reason: "unsafeUrl", errors: [], warnings };
        }
        return { url: render.url, errors: [], warnings };
    }
}
