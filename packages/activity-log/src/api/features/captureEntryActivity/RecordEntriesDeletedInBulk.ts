import { EntryAfterDeleteMultipleEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { CorrelationId } from "~/api/domain/CorrelationId.js";
import { EntryActivityRecorder } from "./abstractions.js";

/**
 * How many records are written at once. Each write is a full CMS create, so writing them one by
 * one makes the request wait on every round-trip in turn; a small bound keeps the burst on the
 * table modest.
 */
const WRITE_CONCURRENCY = 10;

/**
 * One record per entry, all sharing a correlation id.
 *
 * Each entry's timeline is read on its own, so each entry gets its own record. The shared
 * correlation id is what lets a reader see that thirty deletions were one action.
 *
 * Records are written in chunks of `WRITE_CONCURRENCY`, so the time the request spends here grows
 * with the number of chunks rather than the number of entries. The recorder contains each failure
 * on its own, so one bad record cannot stop the rest of its chunk or the chunks after it. Order
 * among the records does not matter: they are one action, on different entries.
 */
class RecordEntriesDeletedInBulkImpl implements EntryAfterDeleteMultipleEventHandler.Interface {
    constructor(private readonly recorder: EntryActivityRecorder.Interface) {}

    async handle(event: EntryAfterDeleteMultipleEventHandler.Event): Promise<void> {
        const { model, entries } = event.payload;
        const correlationId = CorrelationId.generate();

        for (let start = 0; start < entries.length; start += WRITE_CONCURRENCY) {
            const chunk = entries.slice(start, start + WRITE_CONCURRENCY);

            await Promise.all(
                chunk.map(entry => {
                    return this.recorder.record({
                        model,
                        entry,
                        action: "entry.delete",
                        correlationId
                    });
                })
            );
        }
    }
}

export const RecordEntriesDeletedInBulk = EntryAfterDeleteMultipleEventHandler.createImplementation(
    {
        implementation: RecordEntriesDeletedInBulkImpl,
        dependencies: [EntryActivityRecorder]
    }
);
