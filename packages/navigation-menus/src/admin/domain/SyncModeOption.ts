import type { SyncMode } from "./SyncMode.js";

export interface SyncModeOption {
    value: SyncMode;
    label: string;
    description: string;
    publishing: boolean;
}
