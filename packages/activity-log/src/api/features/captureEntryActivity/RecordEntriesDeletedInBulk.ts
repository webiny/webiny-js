import { EntryAfterDeleteMultipleEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { CorrelationId } from "~/api/domain/CorrelationId.js";
import { EntryActivityRecorder } from "./abstractions.js";

/**
 * One record per entry, all sharing a correlation id.
 *
 * Each entry's timeline is read on its own, so each entry gets its own record. The shared
 * correlation id is what lets a reader see that thirty deletions were one action.
 *
 * Records are written one after another rather than in parallel: a burst of concurrent writes
 * inside a request that has already deleted the entries buys nothing, and the recorder contains
 * each failure on its own, so one bad record cannot stop the rest.
 */
class RecordEntriesDeletedInBulkImpl implements EntryAfterDeleteMultipleEventHandler.Interface {
    constructor(private readonly recorder: EntryActivityRecorder.Interface) {}

    async handle(event: EntryAfterDeleteMultipleEventHandler.Event): Promise<void> {
        const { model, entries } = event.payload;
        const correlationId = CorrelationId.generate();

        for (const entry of entries) {
            await this.recorder.record({ model, entry, action: "entry.delete", correlationId });
        }
    }
}

export const RecordEntriesDeletedInBulk = EntryAfterDeleteMultipleEventHandler.createImplementation(
    {
        implementation: RecordEntriesDeletedInBulkImpl,
        dependencies: [EntryActivityRecorder]
    }
);
