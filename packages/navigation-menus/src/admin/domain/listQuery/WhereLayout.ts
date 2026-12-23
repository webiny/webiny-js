import type { ConditionMatch } from "./QueryRow.js";

export interface WhereLayoutEntry {
    rows: Record<string, string>;
    extraKeys: string[];
}

export interface WhereLayout {
    written: string[];
    match: ConditionMatch;
    shape: "flat" | "AND" | "OR" | null;
    entries: WhereLayoutEntry[];
    extraIndex: number | null;
    extraKeys: string[];
}
