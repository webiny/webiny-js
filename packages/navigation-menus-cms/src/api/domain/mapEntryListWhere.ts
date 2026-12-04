import type { EntryListWhere } from "./EntryListQuery.js";

/**
 * The CMS renames only a top-level `location`, so the folder is written as `wbyAco_location`
 * at every level. Everything else is passed through.
 */
export const mapEntryListWhere = (where: EntryListWhere): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(where)) {
        if (value === undefined) {
            continue;
        }
        if (key === "folderId") {
            out.wbyAco_location = { folderId: value };
        } else if (key === "AND" || key === "OR") {
            out[key] = (value as EntryListWhere[]).map(mapEntryListWhere);
        } else {
            out[key] = value;
        }
    }
    return out;
};
