import type { CmsUrlTemplateModel } from "./CmsUrlTemplateModel.js";
import type { NavigationCmsEntry } from "./NavigationCmsEntry.js";

/** The title field's value when it is a non-empty string, else the entry id. */
export class CmsEntryTitle {
    private constructor(private readonly title: string) {}

    static from(
        model: Pick<CmsUrlTemplateModel, "titleFieldId">,
        entry: NavigationCmsEntry
    ): CmsEntryTitle {
        const value = model.titleFieldId ? entry.values[model.titleFieldId] : undefined;
        if (typeof value === "string" && value !== "") {
            return new CmsEntryTitle(value);
        }
        return new CmsEntryTitle(entry.entryId);
    }

    toString(): string {
        return this.title;
    }
}
