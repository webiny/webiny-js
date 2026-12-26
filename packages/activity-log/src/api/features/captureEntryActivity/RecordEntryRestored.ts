import { EntryAfterRestoreFromBinEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RestoreEntryFromBin/index.js";
import { EntryActivityRecorder } from "./abstractions.js";

/** Restoring from the trash bin. Trashing itself arrives as the delete event. */
class RecordEntryRestoredImpl implements EntryAfterRestoreFromBinEventHandler.Interface {
    constructor(private readonly recorder: EntryActivityRecorder.Interface) {}

    async handle(event: EntryAfterRestoreFromBinEventHandler.Event): Promise<void> {
        await this.recorder.record({
            model: event.payload.model,
            entry: event.payload.entry,
            action: "entry.restore"
        });
    }
}

export const RecordEntryRestored = EntryAfterRestoreFromBinEventHandler.createImplementation({
    implementation: RecordEntryRestoredImpl,
    dependencies: [EntryActivityRecorder]
});
