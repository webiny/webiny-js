import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";

export type ModeSwitchAction = "unpublish" | "rollback";

// Decision 12.
const PUBLISHING_MODE_VALUES = SYNC_MODE_OPTIONS.filter(option => option.publishing).map(
    option => option.value
);
const PUBLISHING_MODES = new Set<string>(PUBLISHING_MODE_VALUES);

/** The copies whose unpublish or rollback switches them to Draft mode. */
export const switchesToDraft = (syncMode: string | null): boolean =>
    syncMode !== null && PUBLISHING_MODES.has(syncMode);

/** Ends the unpublish or rollback confirm of a copy that switches to Draft (Decision 17). */
export const SYNC_MODE_DRAFT_SENTENCE = "Its sync mode switches to Draft.";

/** The toast after a write result with `syncModeChanged: "draft"` (Decision 12). */
export const SYNC_MODE_DRAFT_TITLE = "Sync mode is now Draft";

export const syncModeDraftMessage = (
    action: ModeSwitchAction,
    version: number | null,
    languageLabel: string
): string => {
    const text = action === "rollback" ? `Rolling back to revision ${version}` : "Unpublishing";
    return `${text} stopped automatic publishing for ${languageLabel}.`;
};
