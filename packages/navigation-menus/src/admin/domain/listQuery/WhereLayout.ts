import type { ConditionMatch } from "./QueryRow.js";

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
