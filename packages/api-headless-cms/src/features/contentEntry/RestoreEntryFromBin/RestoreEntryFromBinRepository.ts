import { Result } from "@webiny/feature/api";
import { RestoreEntryFromBinRepository as RepositoryAbstraction } from "./abstractions.js";
import { RestoreFromBinStorageOperation } from "~/features/shared/storageOperations/entry/RestoreFromBinStorageOperation.js";
import { EntryFromStorageTransform } from "~/legacy/abstractions.js";
import { EntryToStorageTransform } from "~/legacy/abstractions.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { EntryPersistenceError } from "~/domain/contentEntry/errors.js";
import { RuntimeTenant } from "~/features/runtimeTenant/abstractions.js";

/**
 * RestoreEntryFromBinRepository - Handles storage operations for restoring entries from bin.
 *
 * Responsibilities:
 * - Transform entry to storage format
 * - Call storage operation to restore entry
 * - Transform result back from storage format
 * - Handle storage errors
 */
class RestoreEntryFromBinRepositoryImpl implements RepositoryAbstraction.Interface {
    public constructor(
        private entryToStorageTransform: EntryToStorageTransform.Interface,
        private entryFromStorageTransform: EntryFromStorageTransform.Interface,
        private restoreFromBinStorage: RestoreFromBinStorageOperation.Interface,
        private runtimeTenant: RuntimeTenant.Interface
    ) {}

    public async execute<T extends CmsEntryValues = CmsEntryValues>(
        initialModel: CmsModel,
        initialEntry: CmsEntry<T>
    ): Promise<Result<CmsEntry<T>, RepositoryAbstraction.Error>> {
        const model = this.runtimeTenant.assign(initialModel);
        const entry = this.runtimeTenant.assign(initialEntry);

        try {
            // Transform entry to storage format
            const storageEntry = await this.entryToStorageTransform<T>(model, entry);

            // Call storage operation
            const result = await this.restoreFromBinStorage.execute<T>(model, {
                entry,
                storageEntry
            });

            // Transform result back from storage format
            const transformedEntry = await this.entryFromStorageTransform<T>(model, result);

            return Result.ok(transformedEntry);
        } catch (error) {
            return Result.fail(new EntryPersistenceError(error as Error));
        }
    }
}

export const RestoreEntryFromBinRepository = RepositoryAbstraction.createImplementation({
    implementation: RestoreEntryFromBinRepositoryImpl,
    dependencies: [
        EntryToStorageTransform,
        EntryFromStorageTransform,
        RestoreFromBinStorageOperation,
        RuntimeTenant
    ]
});
