import { EntryAfterMoveEventHandler } from "@webiny/api-headless-cms/features/contentEntry/MoveEntry/index.js";
import { EntryActivityRecorder } from "./abstractions.js";

/** Moving to another folder changes no field values, so the record carries no changeset. */
class RecordEntryMovedImpl implements EntryAfterMoveEventHandler.Interface {
    constructor(private readonly recorder: EntryActivityRecorder.Interface) {}

    async handle(event: EntryAfterMoveEventHandler.Event): Promise<void> {
        await this.recorder.record({
            model: event.payload.model,
            entry: event.payload.entry,
            action: "entry.move"
        });
    }
}

export const RecordEntryMoved = EntryAfterMoveEventHandler.createImplementation({
    implementation: RecordEntryMovedImpl,
    dependencies: [EntryActivityRecorder]
});
