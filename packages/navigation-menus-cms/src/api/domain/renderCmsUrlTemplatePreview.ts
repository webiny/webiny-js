import type { NavigationSettingsFieldPreview } from "@webiny/navigation-menus/api/contracts/index.js";
import type { UrlTemplateValue } from "@webiny/navigation-menus/api/contracts/index.js";
import type { UrlTemplateWarning } from "@webiny/navigation-menus/api/contracts/index.js";
import { isSafeMenuUrl } from "@webiny/navigation-menus/api/contracts/index.js";
import { renderUrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";

/** Renders a valid template for a preview; `warnings` come from its validation. */
export function renderCmsUrlTemplatePreview(
    template: string,
    values: Record<string, UrlTemplateValue>,
    warnings: UrlTemplateWarning[]
): NavigationSettingsFieldPreview {
    const render = renderUrlTemplate(template, values);

    if (render.reason === "missingValue" && render.key === "language") {
        return { reason: "noLanguage", errors: [], warnings };
    }
    if (render.reason) {
        return { reason: render.reason, placeholder: render.key, errors: [], warnings };
    }
    if (!render.url || !isSafeMenuUrl(render.url)) {
        return { reason: "unsafeUrl", errors: [], warnings };
    }
    return { url: render.url, errors: [], warnings };
}
