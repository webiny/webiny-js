/*
 * - `running`: changes that people made on the old storage can still be missing.
 * - `failed`: the same, and nothing carries them over until root tries again.
 * - `finished`: everything that people changed is there.
 */
export type DataSyncStatus = "running" | "failed" | "finished";

/*
 * What people in a tenant may know about its last move to another storage: only how far their own
 * changes are. Plain JSON.
 */
export interface DataSyncRecord {
    /* The same for as long as it's about the same move. */
    id: string;
    status: DataSyncStatus;
}
