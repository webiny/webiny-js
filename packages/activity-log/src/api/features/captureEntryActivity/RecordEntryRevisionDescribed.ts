import { EntryAfterUpdateRevisionDescriptionEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UpdateRevisionDescription/index.js";
import { EntryActivityRecorder } from "./abstractions.js";

/**
 * A revision description is metadata rather than content, so the changeset comes out empty. The
 * original is still passed: this write goes through the same repository as an ordinary save, and a
 * future change there should show up rather than be dropped.
 */
class RecordEntryRevisionDescribedImpl
    implements EntryAfterUpdateRevisionDescriptionEventHandler.Interface
{
    constructor(private readonly recorder: EntryActivityRecorder.Interface) {}

    async handle(event: EntryAfterUpdateRevisionDescriptionEventHandler.Event): Promise<void> {
        await this.recorder.record({
            model: event.payload.model,
            entry: event.payload.entry,
            action: "entry.revision.describe",
            original: event.payload.original
        });
    }
}

export const RecordEntryRevisionDescribed =
    EntryAfterUpdateRevisionDescriptionEventHandler.createImplementation({
        implementation: RecordEntryRevisionDescribedImpl,
        dependencies: [EntryActivityRecorder]
    });
