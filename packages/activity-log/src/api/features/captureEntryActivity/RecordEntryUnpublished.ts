import { EntryAfterUnpublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { EntryActivityRecorder } from "./abstractions.js";

/** Unpublishing changes no field values, so the record carries no changeset. */
class RecordEntryUnpublishedImpl implements EntryAfterUnpublishEventHandler.Interface {
    constructor(private readonly recorder: EntryActivityRecorder.Interface) {}

    async handle(event: EntryAfterUnpublishEventHandler.Event): Promise<void> {
        await this.recorder.record({
            model: event.payload.model,
            entry: event.payload.entry,
            action: "entry.unpublish"
        });
    }
}

export const RecordEntryUnpublished = EntryAfterUnpublishEventHandler.createImplementation({
    implementation: RecordEntryUnpublishedImpl,
    dependencies: [EntryActivityRecorder]
});
