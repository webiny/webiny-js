import { EntryAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { EntryTarget } from "~/api/domain/EntryTarget.js";
import { ActivityPurgeScheduler } from "./abstractions.js";

/**
 * Removes an entry's records once it is permanently deleted.
 *
 * A manual delete, a delete from the trash bin and the scheduled bin purge all reach this event
 * one entry at a time. Trashing reaches it too, with `permanent: false`, and keeps the records:
 * a trashed entry can be restored.
 *
 * A second handler on this event rather than part of the one recording the deletion, so that
 * recording and cleanup fail independently.
 */
class PurgeOnEntryDeletedImpl implements EntryAfterDeleteEventHandler.Interface {
    constructor(private readonly scheduler: ActivityPurgeScheduler.Interface) {}

    async handle(event: EntryAfterDeleteEventHandler.Event): Promise<void> {
        const { model, entry, permanent } = event.payload;

        if (!permanent || model.isPrivate) {
            return;
        }

        await this.scheduler.schedule([EntryTarget.of(entry)]);
    }
}

export const PurgeOnEntryDeleted = EntryAfterDeleteEventHandler.createImplementation({
    implementation: PurgeOnEntryDeletedImpl,
    dependencies: [ActivityPurgeScheduler]
});
