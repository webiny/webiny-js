import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";

export class SyncModeDraftSwitch {
    private static readonly PUBLISHING_MODE_VALUES = SYNC_MODE_OPTIONS.filter(
        option => option.publishing
    ).map(option => option.value);
    private static readonly PUBLISHING_MODES = new Set<string>(
        SyncModeDraftSwitch.PUBLISHING_MODE_VALUES
    );

    public static switchesToDraft(syncMode: string | null): boolean {
        return syncMode !== null && SyncModeDraftSwitch.PUBLISHING_MODES.has(syncMode);
    }
}
