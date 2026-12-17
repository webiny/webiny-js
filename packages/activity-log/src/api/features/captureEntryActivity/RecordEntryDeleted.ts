import { EntryAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import type { ActivityEntryAction } from "~/api/domain/types.js";
import { EntryActivityRecorder } from "./abstractions.js";

/**
 * Trashing and permanent deletion arrive as the same event, told apart by `permanent`: moving an
 * entry to the bin publishes the delete events with `permanent: false`.
 *
 * Removing a permanently deleted entry's records is a separate handler on the same event, so that
 * recording and cleanup fail independently.
 */
class RecordEntryDeletedImpl implements EntryAfterDeleteEventHandler.Interface {
    constructor(private readonly recorder: EntryActivityRecorder.Interface) {}

    async handle(event: EntryAfterDeleteEventHandler.Event): Promise<void> {
        const { model, entry, permanent } = event.payload;

        let action: ActivityEntryAction = "entry.trash";
        if (permanent) {
            action = "entry.delete";
        }

        await this.recorder.record({ model, entry, action });
    }
}

export const RecordEntryDeleted = EntryAfterDeleteEventHandler.createImplementation({
    implementation: RecordEntryDeletedImpl,
    dependencies: [EntryActivityRecorder]
});
