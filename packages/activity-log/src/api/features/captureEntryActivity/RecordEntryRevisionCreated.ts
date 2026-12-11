import { EntryRevisionAfterCreateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";
import { EntryActivityRecorder } from "./abstractions.js";

/**
 * A new revision is compared with the revision it was created from, so its first record says what
 * changed rather than nothing.
 */
class RecordEntryRevisionCreatedImpl implements EntryRevisionAfterCreateEventHandler.Interface {
    constructor(private readonly recorder: EntryActivityRecorder.Interface) {}

    async handle(event: EntryRevisionAfterCreateEventHandler.Event): Promise<void> {
        await this.recorder.record({
            model: event.payload.model,
            entry: event.payload.entry,
            action: "entry.revision.create",
            original: event.payload.original
        });
    }
}

export const RecordEntryRevisionCreated = EntryRevisionAfterCreateEventHandler.createImplementation(
    {
        implementation: RecordEntryRevisionCreatedImpl,
        dependencies: [EntryActivityRecorder]
    }
);
