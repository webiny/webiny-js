import type { QueryRow } from "./QueryRow.js";

export interface PendingRow {
    index: number;
    row: QueryRow;
}
