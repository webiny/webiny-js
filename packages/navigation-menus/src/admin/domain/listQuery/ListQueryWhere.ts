import stableStringify from "fast-json-stable-stringify";
import type { QueryField } from "./QueryField.js";
import type { ConditionMatch } from "./QueryRow.js";
import type { ConditionValue } from "./QueryRow.js";
import type { QueryRow } from "./QueryRow.js";
import type { WhereLayout } from "./WhereLayout.js";
import type { WhereLayoutEntry } from "./WhereLayout.js";
import { ConditionKey } from "./ConditionKey.js";
import { QueryRowKey } from "./QueryRowKey.js";

export interface WrittenWhere {
    where: Record<string, unknown> | undefined;
    layout: WhereLayout;
}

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

interface ReadState {
    fields: QueryField[];
    extractFolder: boolean;
    rows: QueryRow[];
    extra: Entry | null;
    entries: WhereLayoutEntry[];
}

/** The `where` of a list query: written from condition rows, and read back into them. */
export class ListQueryWhere {
    private static readonly FOLDER_KEY = "folderId";
    private static readonly UNREPRESENTABLE: UnrepresentableWhere = { representable: false };

    /** Compares by content; `undefined` and `null` are the same "no filter". */
    static key(where: unknown): string {
        return stableStringify(where ?? null);
    }

    /** Whether two `where` values are the same filter (key order ignored, no filter as `null`). */
    static same(a: unknown, b: unknown): boolean {
        return ListQueryWhere.key(a) === ListQueryWhere.key(b);
    }

    /**
     * Writes the filled rows: nothing → `undefined`; only `extra` → `extra` alone; one row with `all`
     * and no `extra` → flat; otherwise `all` → `{ AND: [...rows, extra] }`, `any` → `{ OR: [...] }`.
     * `extra` with `any` has no caller and is refused.
     */
    static write(
        rows: QueryRow[],
        match: ConditionMatch,
        extra?: Record<string, unknown> | null
    ): WrittenWhere {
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
        layout.entries = filled.map(row => ListQueryWhere.rowLayout(row));
        if (match === "any") {
            if (extra) {
                throw new Error('A list query writes an extra entry with "all" only.');
            }
            layout.shape = "OR";
            const entries = filled.map(row => ListQueryWhere.rowEntry(row));
            return { where: { OR: entries }, layout };
        }
        if (filled.length === 1 && !extra) {
            layout.shape = "flat";
            return { where: ListQueryWhere.rowEntry(filled[0]), layout };
        }
        layout.shape = "AND";
        const entries = filled.map(row => ListQueryWhere.rowEntry(row));
        if (extra) {
            layout.extraIndex = entries.length;
            layout.entries.push({ rows: {}, extraKeys: Object.keys(extra) });
            entries.push({ ...extra });
        }
        return { where: { AND: entries }, layout };
    }

    /**
     * Reads a stored `where` into rows. Representable means structure only: a flat object, `AND` of
     * entries with one or many keys (`all`), or `OR` of one-key entries (`any`). Removed fields and
     * operators still read, marked `unavailable`.
     */
    static read(where: unknown, fields: QueryField[], options: WhereReadOptions): ReadWhere {
        const state: ReadState = {
            fields,
            extractFolder: options.extractFolder,
            rows: [],
            extra: null,
            entries: []
        };
        if (where === undefined || where === null) {
            const layout = ListQueryWhere.storedLayout(state, "all", null);
            return { representable: true, match: "all", rows: [], extra: null, layout };
        }
        if (!ListQueryWhere.isEntry(where)) {
            return ListQueryWhere.UNREPRESENTABLE;
        }
        const keys = Object.keys(where);
        if (keys.includes("AND") || keys.includes("OR")) {
            if (keys.length !== 1) {
                return ListQueryWhere.UNREPRESENTABLE;
            }
            const match: ConditionMatch = keys[0] === "AND" ? "all" : "any";
            if (match === "any" && options.matchFixed === "all") {
                return ListQueryWhere.UNREPRESENTABLE;
            }
            const list = where[keys[0]];
            if (!ListQueryWhere.readList(state, list, match)) {
                return ListQueryWhere.UNREPRESENTABLE;
            }
            const shape = keys[0] === "AND" ? "AND" : "OR";
            const layout = ListQueryWhere.storedLayout(state, match, shape);
            return { representable: true, match, rows: state.rows, extra: state.extra, layout };
        }
        if (!ListQueryWhere.readEntry(state, where, true)) {
            return ListQueryWhere.UNREPRESENTABLE;
        }
        const layout = ListQueryWhere.storedLayout(state, "all", "flat");
        return { representable: true, match: "all", rows: state.rows, extra: state.extra, layout };
    }

    private static copyValue(value: ConditionValue): ConditionValue {
        return Array.isArray(value) ? [...value] : value;
    }

    private static rowEntry(row: QueryRow): Record<string, unknown> {
        const key = ConditionKey.of(row.fieldId, row.operator);
        const empty = row.operator === "empty" || row.operator === "not_empty";
        const value = empty ? null : ListQueryWhere.copyValue(row.value);
        return { [key]: value };
    }

    private static rowLayout(row: QueryRow): WhereLayoutEntry {
        const key = ConditionKey.of(row.fieldId, row.operator);
        return { rows: { [key]: row.key }, extraKeys: [] };
    }

    private static isEntry(value: unknown): value is Entry {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }

    private static isScalar(value: unknown): value is string | number {
        return typeof value === "string" || typeof value === "number";
    }

    private static isConditionValue(value: unknown): value is ConditionValue {
        if (value === null || ListQueryWhere.isScalar(value) || typeof value === "boolean") {
            return true;
        }
        return Array.isArray(value) && value.every(item => ListQueryWhere.isScalar(item));
    }

    private static isLogical(key: string): boolean {
        return key === "AND" || key === "OR";
    }

    /** Adds the rows of one entry; `false` when the entry cannot be shown as rows. */
    private static readEntry(state: ReadState, entry: Entry, folderAllowed: boolean): boolean {
        const layout: WhereLayoutEntry = { rows: {}, extraKeys: [] };
        state.entries.push(layout);
        for (const [key, value] of Object.entries(entry)) {
            if (ListQueryWhere.isLogical(key) || !ListQueryWhere.isConditionValue(value)) {
                return false;
            }
            const isFolder = key === ListQueryWhere.FOLDER_KEY;
            if (folderAllowed && state.extractFolder && isFolder && !state.extra) {
                state.extra = { [key]: value };
                layout.extraKeys.push(key);
                continue;
            }
            const parsed = ConditionKey.read(key, value, state.fields);
            const rowKey = QueryRowKey.create();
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
    }

    private static readList(state: ReadState, list: unknown, match: ConditionMatch): boolean {
        if (!Array.isArray(list)) {
            return false;
        }
        for (const entry of list) {
            if (!ListQueryWhere.isEntry(entry)) {
                return false;
            }
            if (match === "any" && Object.keys(entry).length !== 1) {
                return false;
            }
            if (!ListQueryWhere.readEntry(state, entry, match === "all")) {
                return false;
            }
        }
        return true;
    }

    private static storedLayout(
        state: ReadState,
        match: ConditionMatch,
        shape: WhereLayout["shape"]
    ): WhereLayout {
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
    }
}
