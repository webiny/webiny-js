import type { ConditionMatch } from "./QueryRow.js";
import type { ConditionValue } from "./QueryRow.js";
import type { QueryRow } from "./QueryRow.js";
import { conditionKey } from "./conditionKey.js";

/** One written object: the flat `where` or one `AND` / `OR` entry. */
export interface WhereLayoutEntry {
    /** `where` key → row key, for each row this object holds. */
    rows: Record<string, string>;
    /** The keys of `extra` this object holds. */
    extraKeys: string[];
}

/** How the `where` is laid out, for mapping server error paths to rows. */
export interface WhereLayout {
    /** Row keys in written order. */
    written: string[];
    match: ConditionMatch;
    /** `"flat"`: one object (`entries[0]`); `"AND"` / `"OR"`: a list; `null`: nothing written. */
    shape: "flat" | "AND" | "OR" | null;
    entries: WhereLayoutEntry[];
    /** The index of the entry holding only `extra`, when written in `AND`. */
    extraIndex: number | null;
    /** The keys of `extra` when it is written flat. */
    extraKeys: string[];
}

export interface WrittenWhere {
    where: Record<string, unknown> | undefined;
    layout: WhereLayout;
}

const copyValue = (value: ConditionValue): ConditionValue => {
    return Array.isArray(value) ? [...value] : value;
};

const rowEntry = (row: QueryRow): Record<string, unknown> => {
    const key = conditionKey(row.fieldId, row.operator);
    const empty = row.operator === "empty" || row.operator === "not_empty";
    const value = empty ? null : copyValue(row.value);
    return { [key]: value };
};

const rowLayout = (row: QueryRow): WhereLayoutEntry => {
    const key = conditionKey(row.fieldId, row.operator);
    return { rows: { [key]: row.key }, extraKeys: [] };
};

/**
 * Writes the filled rows: nothing → `undefined`; only `extra` → `extra` alone; one row with `all`
 * and no `extra` → flat; otherwise `all` → `{ AND: [...rows, extra] }`, `any` → `{ OR: [...] }`.
 * `extra` with `any` has no caller and is refused.
 */
export const conditionsToWhere = (
    rows: QueryRow[],
    match: ConditionMatch,
    extra?: Record<string, unknown> | null
): WrittenWhere => {
    const filled = rows.filter(row => row.filled);
    const written = filled.map(row => row.key);
    const layout: WhereLayout = {
        written,
        match,
        shape: null,
        entries: [],
        extraIndex: null,
        extraKeys: []
    };

    if (filled.length === 0) {
        if (!extra) {
            return { where: undefined, layout };
        }
        layout.shape = "flat";
        layout.extraKeys = Object.keys(extra);
        layout.entries = [{ rows: {}, extraKeys: layout.extraKeys }];
        return { where: { ...extra }, layout };
    }
    layout.entries = filled.map(rowLayout);
    if (match === "any") {
        if (extra) {
            throw new Error('A list query writes an extra entry with "all" only.');
        }
        layout.shape = "OR";
        return { where: { OR: filled.map(rowEntry) }, layout };
    }
    if (filled.length === 1 && !extra) {
        layout.shape = "flat";
        return { where: rowEntry(filled[0]), layout };
    }
    layout.shape = "AND";
    const entries = filled.map(rowEntry);
    if (extra) {
        layout.extraIndex = entries.length;
        layout.entries.push({ rows: {}, extraKeys: Object.keys(extra) });
        entries.push({ ...extra });
    }
    return { where: { AND: entries }, layout };
};
