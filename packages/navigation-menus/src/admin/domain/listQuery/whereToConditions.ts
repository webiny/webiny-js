import type { QueryField } from "./QueryField.js";
import type { ConditionMatch, ConditionValue, QueryRow } from "./QueryRow.js";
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
}

/** Adds the rows of one entry; `false` when the entry cannot be shown as rows. */
const readEntry = (state: ReadState, entry: Entry, folderAllowed: boolean): boolean => {
    for (const [key, value] of Object.entries(entry)) {
        if (isLogical(key) || !isConditionValue(value)) {
            return false;
        }
        if (folderAllowed && state.extractFolder && key === FOLDER_KEY && !state.extra) {
            state.extra = { [key]: value };
            continue;
        }
        const parsed = readConditionKey(key, value, state.fields);
        state.rows.push({
            key: createRowKey(),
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
    if (where === undefined || where === null) {
        return { representable: true, match: "all", rows: [], extra: null };
    }
    if (!isEntry(where)) {
        return UNREPRESENTABLE;
    }
    const state: ReadState = {
        fields,
        extractFolder: options.extractFolder,
        rows: [],
        extra: null
    };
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
        return { representable: true, match, rows: state.rows, extra: state.extra };
    }
    if (!readEntry(state, where, true)) {
        return UNREPRESENTABLE;
    }
    return { representable: true, match: "all", rows: state.rows, extra: state.extra };
};
