import { EntryAfterDeleteMultipleEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { EntryTarget } from "~/api/domain/EntryTarget.js";
import { ActivityPurgeScheduler } from "./abstractions.js";

/**
 * Removes the records of entries deleted together.
 *
 * A bulk delete removes the entries in storage directly and publishes no per-entry delete event,
 * so without this handler their records would be left behind. One task clears them all.
 */
class PurgeOnEntriesDeletedInBulkImpl implements EntryAfterDeleteMultipleEventHandler.Interface {
    constructor(private readonly scheduler: ActivityPurgeScheduler.Interface) {}

    async handle(event: EntryAfterDeleteMultipleEventHandler.Event): Promise<void> {
        const { model, entries } = event.payload;

        if (model.isPrivate) {
            return;
        }

        const targets = entries.map(entry => EntryTarget.of(entry));
        await this.scheduler.schedule(targets);
    }
}

export const PurgeOnEntriesDeletedInBulk =
    EntryAfterDeleteMultipleEventHandler.createImplementation({
        implementation: PurgeOnEntriesDeletedInBulkImpl,
        dependencies: [ActivityPurgeScheduler]
    });
