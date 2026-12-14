import type { QueryRow } from "./QueryRow.js";

/** A condition row that is not written yet, with its place among the rows. */
export interface PendingRow {
    index: number;
    row: QueryRow;
}
