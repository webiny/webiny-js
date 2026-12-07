import type { WhereLayout } from "./conditionsToWhere.js";

export interface ConditionErrors {
    /** By row key. */
    rows: Record<string, string>;
    /** The extra entry (the bridge shows it on Folder). */
    extra: string | null;
    /** Errors that map to no row, shown under the rows. */
    block: string | null;
}

const ENTRY_PATH = /^where\.(AND|OR)\.(\d+)(\.|$)/;
const KEY_PATH = /^where\.([^.]+)$/;

interface ErrorTarget {
    kind: "row" | "extra" | "block";
    /** The row key, for `kind: "row"`. */
    row: string;
}

const BLOCK: ErrorTarget = { kind: "block", row: "" };
const EXTRA: ErrorTarget = { kind: "extra", row: "" };

const rowTarget = (row: string): ErrorTarget => ({ kind: "row", row });

const targetOf = (path: string, layout: WhereLayout): ErrorTarget => {
    const entry = ENTRY_PATH.exec(path);
    if (entry) {
        const index = Number(entry[2]);
        if (entry[1] === "AND" && index === layout.extraIndex) {
            return EXTRA;
        }
        const row = layout.written[index];
        return row ? rowTarget(row) : BLOCK;
    }
    const key = KEY_PATH.exec(path);
    if (key && layout.extraKeys.includes(key[1])) {
        return EXTRA;
    }
    if ((key || path === "where") && layout.written.length === 1) {
        return rowTarget(layout.written[0]);
    }
    return BLOCK;
};

/**
 * Maps `where.*` error paths through the written layout: `where.AND.<i>` / `where.OR.<i>` to the
 * row written at `i` (the extra entry at `extraIndex`), a flat extra key to `extra`, `where` and
 * `where.<key>` with one written row to that row, everything else to `block`. First message wins.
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
