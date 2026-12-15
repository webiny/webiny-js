import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";

const PUBLISHING_MODE_VALUES = SYNC_MODE_OPTIONS.filter(option => option.publishing).map(
    option => option.value
);
const PUBLISHING_MODES = new Set<string>(PUBLISHING_MODE_VALUES);

/** The copies whose unpublish or rollback switches them to Draft mode. */
export const switchesToDraft = (syncMode: string | null): boolean =>
    syncMode !== null && PUBLISHING_MODES.has(syncMode);
