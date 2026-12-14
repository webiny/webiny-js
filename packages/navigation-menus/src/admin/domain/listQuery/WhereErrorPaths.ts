import type { ConditionErrors } from "./ConditionErrors.js";
import type { WhereLayout } from "./WhereLayout.js";
import type { WhereLayoutEntry } from "./WhereLayout.js";

interface ErrorTarget {
    kind: "row" | "extra" | "block";
    /** The row key, for `kind: "row"`. */
    row: string;
}

/**
 * Maps `where.*` error paths through the layout: `where.AND.<i>.<key>` (or `OR`) to the row with that
 * key in entry `i`, `where.<key>` to the row with that key in a flat object, an extra key to
 * `extra`; an error on a whole object (`where.AND.<i>`, a flat `where`) to its single row, or to the
 * block when it holds several. Everything else goes to `block`. First message wins.
 */
export class WhereErrorPaths {
    private static readonly ENTRY_PATH = /^where\.(AND|OR)\.(\d+)(?:\.([^.]+))?/;
    private static readonly KEY_PATH = /^where\.([^.]+)/;
    private static readonly BLOCK: ErrorTarget = { kind: "block", row: "" };
    private static readonly EXTRA: ErrorTarget = { kind: "extra", row: "" };

    static map(errors: Record<string, string>, layout: WhereLayout): ConditionErrors {
        const result: ConditionErrors = { rows: {}, extra: null, block: null };
        for (const [path, message] of Object.entries(errors)) {
            if (path !== "where" && !path.startsWith("where.")) {
                continue;
            }
            const target = WhereErrorPaths.targetOf(path, layout);
            if (target.kind === "row") {
                result.rows[target.row] ??= message;
            } else if (target.kind === "extra") {
                result.extra ??= message;
            } else {
                result.block ??= message;
            }
        }
        return result;
    }

    private static rowTarget(row: string): ErrorTarget {
        return { kind: "row", row };
    }

    /** A key inside one stored object: its row, its extra key, or the block. */
    private static keyTarget(entry: WhereLayoutEntry, key: string): ErrorTarget {
        if (entry.extraKeys.includes(key)) {
            return WhereErrorPaths.EXTRA;
        }
        const row = entry.rows[key];
        return row ? WhereErrorPaths.rowTarget(row) : WhereErrorPaths.BLOCK;
    }

    /** An error on a whole object: its single row, its extra, or the block when it holds several. */
    private static objectTarget(entry: WhereLayoutEntry): ErrorTarget {
        const rows = Object.values(entry.rows);
        if (rows.length === 1 && entry.extraKeys.length === 0) {
            return WhereErrorPaths.rowTarget(rows[0]);
        }
        if (rows.length === 0 && entry.extraKeys.length > 0) {
            return WhereErrorPaths.EXTRA;
        }
        return WhereErrorPaths.BLOCK;
    }

    private static targetOf(path: string, layout: WhereLayout): ErrorTarget {
        const entryPath = WhereErrorPaths.ENTRY_PATH.exec(path);
        if (entryPath) {
            const index = Number(entryPath[2]);
            const entry = layout.entries[index];
            if (layout.shape !== entryPath[1] || !entry) {
                return WhereErrorPaths.BLOCK;
            }
            if (entryPath[3]) {
                return WhereErrorPaths.keyTarget(entry, entryPath[3]);
            }
            return WhereErrorPaths.objectTarget(entry);
        }
        if (path === "where") {
            if (layout.shape === "flat") {
                return WhereErrorPaths.objectTarget(layout.entries[0]);
            }
            return WhereErrorPaths.BLOCK;
        }
        const keyPath = WhereErrorPaths.KEY_PATH.exec(path);
        if (keyPath && layout.shape === "flat") {
            return WhereErrorPaths.keyTarget(layout.entries[0], keyPath[1]);
        }
        if (keyPath && layout.written.length === 1 && layout.entries.length === 1) {
            return WhereErrorPaths.rowTarget(layout.written[0]);
        }
        return WhereErrorPaths.BLOCK;
    }
}
