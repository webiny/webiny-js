import { EntryAfterCreateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { EntryActivityRecorder } from "./abstractions.js";

/**
 * A create has no before-state, so it carries no changeset: the action is the information. Listing
 * every populated field would bury the timeline.
 */
class RecordEntryCreatedImpl implements EntryAfterCreateEventHandler.Interface {
    constructor(private readonly recorder: EntryActivityRecorder.Interface) {}

    async handle(event: EntryAfterCreateEventHandler.Event): Promise<void> {
        await this.recorder.record({
            model: event.payload.model,
            entry: event.payload.entry,
            action: "entry.create"
        });
    }
}

export const RecordEntryCreated = EntryAfterCreateEventHandler.createImplementation({
    implementation: RecordEntryCreatedImpl,
    dependencies: [EntryActivityRecorder]
});
