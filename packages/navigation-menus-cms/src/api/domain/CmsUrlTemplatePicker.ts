import type { NavigationResolvedSettings } from "@webiny/navigation-menus/api/contracts/index.js";
import type { CmsUrlTemplateKind } from "./CmsUrlTemplateKind.js";

/** Picks the URL template a CMS node renders from its resolved settings. */
export class CmsUrlTemplatePicker {
    /**
     * Node override first; otherwise the first settings level (node level skipped) that holds
     * either the per-model template or the default template, per-model winning on the same level.
     */
    static pick(
        settings: NavigationResolvedSettings,
        kind: CmsUrlTemplateKind,
        modelId: string
    ): string | undefined {
        const defaultKey = `cms.${kind}UrlTemplate`;
        if (settings.source(defaultKey) === "node") {
            return CmsUrlTemplatePicker.asTemplate(settings.value(defaultKey));
        }

        const modelKey = `cms.models.${modelId}.${kind}UrlTemplate`;
        for (const { level, values } of settings.levels) {
            if (level === "node") {
                continue;
            }
            if (Object.hasOwn(values, modelKey)) {
                return CmsUrlTemplatePicker.asTemplate(values[modelKey]);
            }
            if (Object.hasOwn(values, defaultKey)) {
                return CmsUrlTemplatePicker.asTemplate(values[defaultKey]);
            }
        }
        return undefined;
    }

    private static asTemplate(value: unknown): string | undefined {
        return typeof value === "string" ? value : undefined;
    }
}
