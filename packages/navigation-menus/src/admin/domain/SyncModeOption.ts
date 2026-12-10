import type { SyncMode } from "./SyncMode.js";

/** One sync mode as the admin shows it. */
export interface SyncModeOption {
    value: SyncMode;
    label: string;
    description: string;
    /** The mode publishes without an editor, so it needs the publish permission. */
    publishing: boolean;
}
