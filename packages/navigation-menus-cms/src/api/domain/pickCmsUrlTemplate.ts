import type { NavigationResolvedSettings } from "@webiny/api-core/features/navigationMenus/index.js";
import type { CmsUrlTemplateKind } from "./CmsUrlTemplateKind.js";

const asTemplate = (value: unknown): string | undefined => {
    return typeof value === "string" ? value : undefined;
};

/**
 * Node override first; otherwise the first settings level (node level skipped) that holds
 * either the per-model template or the default template, per-model winning on the same level.
 */
export function pickCmsUrlTemplate(
    settings: NavigationResolvedSettings,
    kind: CmsUrlTemplateKind,
    modelId: string
): string | undefined {
    const defaultKey = `cms.${kind}UrlTemplate`;
    if (settings.source(defaultKey) === "node") {
        return asTemplate(settings.value(defaultKey));
    }

    const modelKey = `cms.models.${modelId}.${kind}UrlTemplate`;
    for (const { level, values } of settings.levels) {
        if (level === "node") {
            continue;
        }
        if (Object.hasOwn(values, modelKey)) {
            return asTemplate(values[modelKey]);
        }
        if (Object.hasOwn(values, defaultKey)) {
            return asTemplate(values[defaultKey]);
        }
    }
    return undefined;
}
