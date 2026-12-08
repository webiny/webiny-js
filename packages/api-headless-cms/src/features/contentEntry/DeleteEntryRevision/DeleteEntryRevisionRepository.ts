import { Result } from "@webiny/feature/api";
import { DeleteEntryRevisionRepository as RepositoryAbstraction } from "./abstractions.js";
import { EntryPersistenceError } from "~/domain/contentEntry/errors.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { DeleteEntryRevisionStorageOperation } from "~/features/shared/storageOperations/entry/DeleteEntryRevisionStorageOperation.js";
import { EntryToStorageTransform } from "~/legacy/abstractions.js";
import { isEntryLevelEntryMetaField } from "~/constants.js";
import { pickEntryMetaFields } from "~/constants.js";
import { RuntimeTenant } from "~/features/runtimeTenant/abstractions.js";

/**
 * DeleteEntryRevisionRepository - Handles storage operations for deleting entry revisions.
 */
class DeleteEntryRevisionRepositoryImpl implements RepositoryAbstraction.Interface {
    public constructor(
        private entryToStorageTransform: EntryToStorageTransform.Interface,
        private deleteEntryRevisionStorage: DeleteEntryRevisionStorageOperation.Interface,
        private runtimeTenant: RuntimeTenant.Interface
    ) {}

    async execute(params: {
        model: CmsModel;
        entry: CmsEntry;
        latestEntry: CmsEntry | null;
    }): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = this.runtimeTenant.assign(params.model);
        const entry = this.runtimeTenant.assign(params.entry);

        const latestEntry = params.latestEntry
            ? this.runtimeTenant.assign(params.latestEntry)
            : null;

        try {
            const storageEntry = await this.entryToStorageTransform(model, entry);

            let storageLatestEntry = null;
            if (latestEntry) {
                // Pick entry-level meta fields from the deleted entry to update the new latest
                const pickedEntryLevelMetaFields = pickEntryMetaFields(
                    entry,
                    isEntryLevelEntryMetaField
                );

                // If the deleted revision was published, clear the live field
                // so the new latest entry does not inherit a stale live pointer.
                if (entry.status === "published") {
                    pickedEntryLevelMetaFields.live = null;
                }

                const updatedLatestEntry = {
                    ...latestEntry,
                    ...pickedEntryLevelMetaFields
                };

                storageLatestEntry = await this.entryToStorageTransform(model, updatedLatestEntry);
            }

            await this.deleteEntryRevisionStorage.execute(model, {
                entry,
                storageEntry,
                latestEntry: latestEntry,
                latestStorageEntry: storageLatestEntry
            });

            return Result.ok();
        } catch (error) {
            return Result.fail(new EntryPersistenceError(error as Error));
        }
    }
}

export const DeleteEntryRevisionRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteEntryRevisionRepositoryImpl,
    dependencies: [EntryToStorageTransform, DeleteEntryRevisionStorageOperation, RuntimeTenant]
});
