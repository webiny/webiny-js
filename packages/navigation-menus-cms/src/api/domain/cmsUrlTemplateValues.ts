import type { UrlTemplateValue } from "@webiny/api-core/features/navigationMenus/index.js";
import type { NavigationCmsEntry } from "./NavigationCmsEntry.js";
import type { CmsUrlTemplateModel } from "./CmsUrlTemplateModel.js";
import { ENTRY_VALUES_PREFIX } from "./entryValuesPrefix.js";
import { cmsEntryUrlTemplateKeys } from "./cmsUrlTemplateKeys.js";

export function cmsModelUrlTemplateValues(
    modelId: string,
    language?: string
): Record<string, UrlTemplateValue> {
    return { modelId, language };
}

/** Holds exactly the keys `cmsEntryUrlTemplateKeys(model)` lists: no other entry value is reachable. */
export function cmsEntryUrlTemplateValues(
    model: CmsUrlTemplateModel,
    entry: NavigationCmsEntry,
    language?: string
): Record<string, UrlTemplateValue> {
    const values: Record<string, UrlTemplateValue> = {
        modelId: model.modelId,
        language,
        "entry.id": entry.id,
        "entry.entryId": entry.entryId,
        "entry.createdOn": entry.createdOn,
        "entry.firstPublishedOn": entry.firstPublishedOn,
        "entry.lastPublishedOn": entry.lastPublishedOn
    };

    for (const key of cmsEntryUrlTemplateKeys(model)) {
        if (!key.name.startsWith(ENTRY_VALUES_PREFIX)) {
            continue;
        }
        const value = entry.values[key.name.slice(ENTRY_VALUES_PREFIX.length)];
        values[key.name] = typeof value === "string" ? value : undefined;
    }

    return values;
}
