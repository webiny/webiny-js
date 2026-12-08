import { Result } from "@webiny/feature/api";
import { GetRevisionByIdRepository as RepositoryAbstraction } from "./abstractions.js";
import { EntryPersistenceError } from "~/domain/contentEntry/errors.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { GetRevisionByIdStorageOperation } from "~/features/shared/storageOperations/entry/GetRevisionByIdStorageOperation.js";
import { EntryFromStorageTransform } from "~/legacy/abstractions.js";
import { RuntimeTenant } from "~/features/runtimeTenant/abstractions.js";

/**
 * GetRevisionByIdRepository - Fetches entry revision from storage and transforms it.
 * Returns entry or fails with EntryNotFoundError if not found.
 */
class GetRevisionByIdRepositoryImpl implements RepositoryAbstraction.Interface {
    public constructor(
        private entryFromStorageTransform: EntryFromStorageTransform.Interface,
        private getRevisionByIdStorage: GetRevisionByIdStorageOperation.Interface,
        private runtimeTenant: RuntimeTenant.Interface
    ) {}

    async execute<T extends CmsEntryValues = CmsEntryValues>(
        initialModel: CmsModel,
        id: string
    ): Promise<Result<CmsEntry<T>, RepositoryAbstraction.Error>> {
        const model = this.runtimeTenant.assign(initialModel);

        try {
            // Fetch from storage
            const storageEntry = await this.getRevisionByIdStorage.execute<T>(model, {
                id
            });

            if (!storageEntry) {
                return Result.fail(new EntryNotFoundError(id));
            }

            // Transform storage entry to domain entry
            const entry = await this.entryFromStorageTransform<T>(model, storageEntry);

            return Result.ok(entry);
        } catch (error) {
            return Result.fail(new EntryPersistenceError(error as Error));
        }
    }
}

export const GetRevisionByIdRepository = RepositoryAbstraction.createImplementation({
    implementation: GetRevisionByIdRepositoryImpl,
    dependencies: [EntryFromStorageTransform, GetRevisionByIdStorageOperation, RuntimeTenant]
});
