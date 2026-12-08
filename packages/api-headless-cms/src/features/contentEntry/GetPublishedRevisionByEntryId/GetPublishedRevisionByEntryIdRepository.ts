import { Result } from "@webiny/feature/api";
import { GetPublishedRevisionByEntryIdRepository as RepositoryAbstraction } from "./abstractions.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { EntryPersistenceError } from "~/domain/contentEntry/errors.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { GetPublishedRevisionByEntryIdStorageOperation } from "~/features/shared/storageOperations/entry/GetPublishedRevisionByEntryIdStorageOperation.js";
import { EntryFromStorageTransform } from "~/legacy/abstractions.js";
import { RuntimeTenant } from "~/features/runtimeTenant/abstractions.js";

/**
 * GetPublishedRevisionByEntryIdRepository - Fetches published revision from storage.
 * Returns null if entry not found or is deleted.
 */
class GetPublishedRevisionByEntryIdRepositoryImpl implements RepositoryAbstraction.Interface {
    public constructor(
        private entryFromStorageTransform: EntryFromStorageTransform.Interface,
        private getPublishedRevisionByEntryIdStorage: GetPublishedRevisionByEntryIdStorageOperation.Interface,
        private runtimeTenant: RuntimeTenant.Interface
    ) {}

    public async execute<T extends CmsEntryValues = CmsEntryValues>(
        initialModel: CmsModel,
        entryId: string
    ): Promise<Result<CmsEntry<T>, RepositoryAbstraction.Error>> {
        const model = this.runtimeTenant.assign(initialModel);

        try {
            // Get published revision from storage
            const storageEntry = await this.getPublishedRevisionByEntryIdStorage.execute<T>(model, {
                id: entryId
            });

            if (!storageEntry || storageEntry.wbyDeleted) {
                return Result.fail(new EntryNotFoundError(entryId));
            }

            // Transform storage entry to domain entry
            const entry = await this.entryFromStorageTransform(model, storageEntry);

            return Result.ok(entry);
        } catch (error) {
            return Result.fail(new EntryPersistenceError(error as Error));
        }
    }
}

export const GetPublishedRevisionByEntryIdRepository = RepositoryAbstraction.createImplementation({
    implementation: GetPublishedRevisionByEntryIdRepositoryImpl,
    dependencies: [
        EntryFromStorageTransform,
        GetPublishedRevisionByEntryIdStorageOperation,
        RuntimeTenant
    ]
});
