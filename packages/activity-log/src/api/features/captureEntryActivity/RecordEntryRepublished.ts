import { EntryAfterRepublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { EntryActivityRecorder } from "./abstractions.js";

/** Republishing refreshes the published copy; the event carries no before-state. */
class RecordEntryRepublishedImpl implements EntryAfterRepublishEventHandler.Interface {
    constructor(private readonly recorder: EntryActivityRecorder.Interface) {}

    async handle(event: EntryAfterRepublishEventHandler.Event): Promise<void> {
        await this.recorder.record({
            model: event.payload.model,
            entry: event.payload.entry,
            action: "entry.republish"
        });
    }
}

export const RecordEntryRepublished = EntryAfterRepublishEventHandler.createImplementation({
    implementation: RecordEntryRepublishedImpl,
    dependencies: [EntryActivityRecorder]
});
