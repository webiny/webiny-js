import type { CmsListModel } from "./EntryListQuery.js";
import type { EntryListWhere } from "./EntryListQuery.js";
import { cmsListFields } from "./cmsListFields.js";
import { DateOnlyCondition } from "./DateOnlyCondition.js";
import { parseWhereKey } from "./parseWhereKey.js";

interface WhereFieldIds {
    all: Set<string>;
    dateOnly: Set<string>;
}

const mapWhere = (where: EntryListWhere, fieldIds: WhereFieldIds): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    const dayConditions: EntryListWhere[] = [];
    for (const [key, value] of Object.entries(where)) {
        if (value === undefined) {
            continue;
        }
        if (key === "folderId") {
            out.wbyAco_location = { folderId: value };
            continue;
        }
        if (key === "AND" || key === "OR") {
            const children = value as EntryListWhere[];
            out[key] = children.map(child => mapWhere(child, fieldIds));
            continue;
        }
        const parsed = parseWhereKey(key, fieldIds.all);
        if (parsed && fieldIds.dateOnly.has(parsed.fieldId)) {
            const condition = DateOnlyCondition.from(parsed.fieldId, parsed.operator, value);
            if (condition) {
                dayConditions.push(condition.toWhere());
                continue;
            }
        }
        out[key] = value;
    }
    if (dayConditions.length > 0) {
        const mappedAnd = out.AND as Record<string, unknown>[] | undefined;
        out.AND = [...(mappedAnd ?? []), ...dayConditions];
    }
    return out;
};

/**
 * Maps a stored `where` onto the CMS list input. The CMS renames only a top-level `location`, so
 * the folder is written as `wbyAco_location` at every level. A day on a date-only field becomes
 * bounds on the stored midnight value (`DateOnlyCondition`), added to the level's `AND`.
 * Everything else is passed through.
 */
export const mapEntryListWhere = (
    model: CmsListModel,
    where: EntryListWhere
): Record<string, unknown> => {
    const fieldIds: WhereFieldIds = { all: new Set(), dateOnly: new Set() };
    for (const field of cmsListFields(model)) {
        fieldIds.all.add(field.id);
        if (field.valueType === "dateOnly") {
            fieldIds.dateOnly.add(field.id);
        }
    }
    return mapWhere(where, fieldIds);
};
