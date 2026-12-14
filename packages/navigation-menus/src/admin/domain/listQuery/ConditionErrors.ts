export interface ConditionErrors {
    /** By row key. */
    rows: Record<string, string>;
    /** The extra entry (the bridge shows it on Folder). */
    extra: string | null;
    /** Errors that map to no row, shown under the rows. */
    block: string | null;
}
