import type { NavigationResolvedSettings } from "@webiny/navigation-menus/api/contracts/index.js";
import type { CmsUrlTemplateKind } from "./CmsUrlTemplateKind.js";

export class CmsUrlTemplatePicker {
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
