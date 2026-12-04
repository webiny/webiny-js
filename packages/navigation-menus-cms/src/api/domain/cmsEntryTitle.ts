import type { CmsUrlTemplateModel } from "./CmsUrlTemplateModel.js";
import type { NavigationCmsEntry } from "./NavigationCmsEntry.js";

/** The title field's value when it is a non-empty string, else the entry id. */
export function cmsEntryTitle(
    model: Pick<CmsUrlTemplateModel, "titleFieldId">,
    entry: NavigationCmsEntry
): string {
    const value = model.titleFieldId ? entry.values[model.titleFieldId] : undefined;
    return typeof value === "string" && value !== "" ? value : entry.entryId;
}
