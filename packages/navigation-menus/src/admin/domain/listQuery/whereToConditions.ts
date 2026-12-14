import type { QueryField } from "./QueryField.js";
import type { ConditionMatch } from "./QueryRow.js";
import type { ConditionValue } from "./QueryRow.js";
import type { QueryRow } from "./QueryRow.js";
import type { WhereLayout } from "./conditionsToWhere.js";
import type { WhereLayoutEntry } from "./conditionsToWhere.js";
import { createRowKey } from "./createRowKey.js";
import { readConditionKey } from "./readConditionKey.js";

const FOLDER_KEY = "folderId";

export interface WhereReadOptions {
    /** One `{ folderId }` entry or key becomes `extra` (the page list folder). */
    extractFolder: boolean;
    /** `"all"`: a stored `{ OR: [...] }` is not representable (the page list). */
    matchFixed: "all" | null;
}

export interface RepresentableWhere {
    representable: true;
    match: ConditionMatch;
    rows: QueryRow[];
    extra: Record<string, unknown> | null;
    /** The stored shape: which rows each stored object holds, for mapping error paths. */
    layout: WhereLayout;
}

export interface UnrepresentableWhere {
    representable: false;
}

export type ReadWhere = RepresentableWhere | UnrepresentableWhere;

type Entry = Record<string, unknown>;

const UNREPRESENTABLE: UnrepresentableWhere = { representable: false };

const isEntry = (value: unknown): value is Entry => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const isScalar = (value: unknown): value is string | number => {
    return typeof value === "string" || typeof value === "number";
};

const isConditionValue = (value: unknown): value is ConditionValue => {
    if (value === null || isScalar(value) || typeof value === "boolean") {
        return true;
    }
    return Array.isArray(value) && value.every(isScalar);
};

const isLogical = (key: string): boolean => key === "AND" || key === "OR";

interface ReadState {
    fields: QueryField[];
    extractFolder: boolean;
    rows: QueryRow[];
    extra: Entry | null;
    entries: WhereLayoutEntry[];
}

/** Adds the rows of one entry; `false` when the entry cannot be shown as rows. */
const readEntry = (state: ReadState, entry: Entry, folderAllowed: boolean): boolean => {
    const layout: WhereLayoutEntry = { rows: {}, extraKeys: [] };
    state.entries.push(layout);
    for (const [key, value] of Object.entries(entry)) {
        if (isLogical(key) || !isConditionValue(value)) {
            return false;
        }
        if (folderAllowed && state.extractFolder && key === FOLDER_KEY && !state.extra) {
            state.extra = { [key]: value };
            layout.extraKeys.push(key);
            continue;
        }
        const parsed = readConditionKey(key, value, state.fields);
        const rowKey = createRowKey();
        layout.rows[key] = rowKey;
        state.rows.push({
            key: rowKey,
            fieldId: parsed.fieldId,
            operator: parsed.operator,
            value: Array.isArray(value) ? [...value] : value,
            filled: true,
            unavailable: parsed.unavailable
        });
    }
    return true;
};

const readList = (state: ReadState, list: unknown, match: ConditionMatch): boolean => {
    if (!Array.isArray(list)) {
        return false;
    }
    for (const entry of list) {
        if (!isEntry(entry)) {
            return false;
        }
        if (match === "any" && Object.keys(entry).length !== 1) {
            return false;
        }
        if (!readEntry(state, entry, match === "all")) {
            return false;
        }
    }
    return true;
};

const storedLayout = (
    state: ReadState,
    match: ConditionMatch,
    shape: WhereLayout["shape"]
): WhereLayout => {
    const layout: WhereLayout = {
        written: state.rows.map(row => row.key),
        match,
        shape,
        entries: state.entries,
        extraIndex: null,
        extraKeys: []
    };
    if (shape === "flat") {
        layout.extraKeys = state.entries[0].extraKeys;
        return layout;
    }
    const index = state.entries.findIndex(
        entry => entry.extraKeys.length > 0 && Object.keys(entry.rows).length === 0
    );
    layout.extraIndex = index === -1 ? null : index;
    return layout;
};

/**
 * Reads a stored `where` into rows. Representable means structure only: a flat object, `AND` of
 * entries with one or many keys (`all`), or `OR` of one-key entries (`any`). Removed fields and
 * operators still read, marked `unavailable`.
 */
export const whereToConditions = (
    where: unknown,
    fields: QueryField[],
    options: WhereReadOptions
): ReadWhere => {
    const state: ReadState = {
        fields,
        extractFolder: options.extractFolder,
        rows: [],
        extra: null,
        entries: []
    };
    if (where === undefined || where === null) {
        const layout = storedLayout(state, "all", null);
        return { representable: true, match: "all", rows: [], extra: null, layout };
    }
    if (!isEntry(where)) {
        return UNREPRESENTABLE;
    }
    const keys = Object.keys(where);
    if (keys.includes("AND") || keys.includes("OR")) {
        if (keys.length !== 1) {
            return UNREPRESENTABLE;
        }
        const match: ConditionMatch = keys[0] === "AND" ? "all" : "any";
        if (match === "any" && options.matchFixed === "all") {
            return UNREPRESENTABLE;
        }
        const list = where[keys[0]];
        if (!readList(state, list, match)) {
            return UNREPRESENTABLE;
        }
        const layout = storedLayout(state, match, keys[0] === "AND" ? "AND" : "OR");
        return { representable: true, match, rows: state.rows, extra: state.extra, layout };
    }
    if (!readEntry(state, where, true)) {
        return UNREPRESENTABLE;
    }
    const layout = storedLayout(state, "all", "flat");
    return { representable: true, match: "all", rows: state.rows, extra: state.extra, layout };
};
