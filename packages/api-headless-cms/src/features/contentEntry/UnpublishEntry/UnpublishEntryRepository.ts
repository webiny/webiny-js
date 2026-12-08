import { Result } from "@webiny/feature/api";
import { UnpublishEntryRepository as RepositoryAbstraction } from "./abstractions.js";
import { EntryPersistenceError } from "~/domain/contentEntry/errors.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { UnpublishEntryStorageOperation } from "~/features/shared/storageOperations/entry/UnpublishEntryStorageOperation.js";
import { EntryToStorageTransform } from "~/legacy/abstractions.js";
import { RuntimeTenant } from "~/features/runtimeTenant/abstractions.js";

/**
 * UnpublishEntryRepository - Handles persistence of entry unpublish.
 * Transforms domain entry to storage format and persists unpublish operation.
 */
class UnpublishEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    public constructor(
        private entryToStorageTransform: EntryToStorageTransform.Interface,
        private unpublishEntryStorage: UnpublishEntryStorageOperation.Interface,
        private runtimeTenant: RuntimeTenant.Interface
    ) {}

    public async execute<T extends CmsEntryValues = CmsEntryValues>(
        initialModel: CmsModel,
        initialEntry: CmsEntry<T>
    ): Promise<Result<CmsEntry<T>, RepositoryAbstraction.Error>> {
        const model = this.runtimeTenant.assign(initialModel);
        const entry = this.runtimeTenant.assign(initialEntry);

        try {
            // Transform domain entry to storage format
            const storageEntry = await this.entryToStorageTransform<T>(model, entry);

            // Persist unpublish to storage
            const result = await this.unpublishEntryStorage.execute<T>(model, {
                entry,
                storageEntry
            });

            return Result.ok(result);
        } catch (error) {
            return Result.fail(new EntryPersistenceError(error as Error));
        }
    }
}

export const UnpublishEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: UnpublishEntryRepositoryImpl,
    dependencies: [EntryToStorageTransform, UnpublishEntryStorageOperation, RuntimeTenant]
});
