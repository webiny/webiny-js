import type { ConditionMatch, ConditionValue, QueryRow } from "./QueryRow.js";
import { conditionKey } from "./conditionKey.js";

/** Where each written row and the extra entry landed, for mapping server error paths. */
export interface WhereLayout {
    /** Row keys in written order. */
    written: string[];
    match: ConditionMatch;
    /** The index of the extra entry in `AND`, when written there. */
    extraIndex: number | null;
    /** The keys of `extra` when it is written flat (no rows). */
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
    const layout: WhereLayout = { written, match, extraIndex: null, extraKeys: [] };

    if (filled.length === 0) {
        if (!extra) {
            return { where: undefined, layout };
        }
        layout.extraKeys = Object.keys(extra);
        return { where: { ...extra }, layout };
    }
    if (match === "any") {
        if (extra) {
            throw new Error('A list query writes an extra entry with "all" only.');
        }
        return { where: { OR: filled.map(rowEntry) }, layout };
    }
    if (filled.length === 1 && !extra) {
        return { where: rowEntry(filled[0]), layout };
    }
    const entries = filled.map(rowEntry);
    if (extra) {
        layout.extraIndex = entries.length;
        entries.push({ ...extra });
    }
    return { where: { AND: entries }, layout };
};
