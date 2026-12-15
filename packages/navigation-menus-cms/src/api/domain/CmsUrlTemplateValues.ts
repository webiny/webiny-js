import type { UrlTemplateValue } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationCmsEntry } from "./NavigationCmsEntry.js";
import type { CmsUrlTemplateModel } from "./CmsUrlTemplateModel.js";
import { CmsUrlTemplateKeys } from "./CmsUrlTemplateKeys.js";

/** The values a CMS URL template is rendered with. */
export class CmsUrlTemplateValues {
    static forModel(modelId: string, language?: string): Record<string, UrlTemplateValue> {
        return { modelId, language };
    }

    /** Holds exactly the keys `CmsUrlTemplateKeys.entry(model)` lists: no other entry value is reachable. */
    static forEntry(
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

        const prefix = CmsUrlTemplateKeys.ENTRY_VALUES_PREFIX;
        for (const key of CmsUrlTemplateKeys.entry(model)) {
            if (!key.name.startsWith(prefix)) {
                continue;
            }
            const value = entry.values[key.name.slice(prefix.length)];
            values[key.name] = typeof value === "string" ? value : undefined;
        }

        return values;
    }
}
