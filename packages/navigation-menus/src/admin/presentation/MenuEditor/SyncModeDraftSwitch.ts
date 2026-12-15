import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";

/** The publishing sync modes: an unpublish or a rollback switches such a copy to Draft mode. */
export class SyncModeDraftSwitch {
    private static readonly PUBLISHING_MODE_VALUES = SYNC_MODE_OPTIONS.filter(
        option => option.publishing
    ).map(option => option.value);
    private static readonly PUBLISHING_MODES = new Set<string>(
        SyncModeDraftSwitch.PUBLISHING_MODE_VALUES
    );

    /** The copies whose unpublish or rollback switches them to Draft mode. */
    public static switchesToDraft(syncMode: string | null): boolean {
        return syncMode !== null && SyncModeDraftSwitch.PUBLISHING_MODES.has(syncMode);
    }
}
