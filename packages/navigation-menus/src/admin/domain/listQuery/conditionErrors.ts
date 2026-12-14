import type { WhereLayout } from "./conditionsToWhere.js";
import type { WhereLayoutEntry } from "./conditionsToWhere.js";

export interface ConditionErrors {
    /** By row key. */
    rows: Record<string, string>;
    /** The extra entry (the bridge shows it on Folder). */
    extra: string | null;
    /** Errors that map to no row, shown under the rows. */
    block: string | null;
}

const ENTRY_PATH = /^where\.(AND|OR)\.(\d+)(?:\.([^.]+))?/;
const KEY_PATH = /^where\.([^.]+)/;

interface ErrorTarget {
    kind: "row" | "extra" | "block";
    /** The row key, for `kind: "row"`. */
    row: string;
}

const BLOCK: ErrorTarget = { kind: "block", row: "" };
const EXTRA: ErrorTarget = { kind: "extra", row: "" };

const rowTarget = (row: string): ErrorTarget => ({ kind: "row", row });

/** A key inside one stored object: its row, its extra key, or the block. */
const keyTarget = (entry: WhereLayoutEntry, key: string): ErrorTarget => {
    if (entry.extraKeys.includes(key)) {
        return EXTRA;
    }
    const row = entry.rows[key];
    return row ? rowTarget(row) : BLOCK;
};

/** An error on a whole object: its single row, its extra, or the block when it holds several. */
const objectTarget = (entry: WhereLayoutEntry): ErrorTarget => {
    const rows = Object.values(entry.rows);
    if (rows.length === 1 && entry.extraKeys.length === 0) {
        return rowTarget(rows[0]);
    }
    if (rows.length === 0 && entry.extraKeys.length > 0) {
        return EXTRA;
    }
    return BLOCK;
};

const targetOf = (path: string, layout: WhereLayout): ErrorTarget => {
    const entryPath = ENTRY_PATH.exec(path);
    if (entryPath) {
        const index = Number(entryPath[2]);
        const entry = layout.entries[index];
        if (layout.shape !== entryPath[1] || !entry) {
            return BLOCK;
        }
        return entryPath[3] ? keyTarget(entry, entryPath[3]) : objectTarget(entry);
    }
    if (path === "where") {
        return layout.shape === "flat" ? objectTarget(layout.entries[0]) : BLOCK;
    }
    const keyPath = KEY_PATH.exec(path);
    if (keyPath && layout.shape === "flat") {
        return keyTarget(layout.entries[0], keyPath[1]);
    }
    if (keyPath && layout.written.length === 1 && layout.entries.length === 1) {
        return rowTarget(layout.written[0]);
    }
    return BLOCK;
};

/**
 * Maps `where.*` error paths through the layout: `where.AND.<i>.<key>` (or `OR`) to the row with that
 * key in entry `i`, `where.<key>` to the row with that key in a flat object, an extra key to
 * `extra`; an error on a whole object (`where.AND.<i>`, a flat `where`) to its single row, or to the
 * block when it holds several. Everything else goes to `block`. First message wins.
 */
export const conditionErrors = (
    errors: Record<string, string>,
    layout: WhereLayout
): ConditionErrors => {
    const result: ConditionErrors = { rows: {}, extra: null, block: null };
    for (const [path, message] of Object.entries(errors)) {
        if (path !== "where" && !path.startsWith("where.")) {
            continue;
        }
        const target = targetOf(path, layout);
        if (target.kind === "row") {
            result.rows[target.row] ??= message;
        } else if (target.kind === "extra") {
            result.extra ??= message;
        } else {
            result.block ??= message;
        }
    }
    return result;
};
