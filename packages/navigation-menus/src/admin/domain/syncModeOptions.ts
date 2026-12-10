import type { SyncModeOption } from "./SyncModeOption.js";

// Decision 8: labels from the brief; the descriptions are placeholders.
export const SYNC_MODE_OPTIONS: SyncModeOption[] = [
    {
        value: "manual",
        label: "Manual",
        description: "Nothing happens automatically. Use Sync now.",
        publishing: false
    },
    {
        value: "draft",
        label: "Draft",
        description: "Changes from the original arrive as a draft. You publish.",
        publishing: false
    },
    {
        value: "publish",
        label: "Publish (with original)",
        description: "Publishes together with the original.",
        publishing: true
    },
    {
        value: "publishWhenTranslated",
        label: "Publish when translated",
        description: "Publishes by itself once every node is translated.",
        publishing: true
    }
];
