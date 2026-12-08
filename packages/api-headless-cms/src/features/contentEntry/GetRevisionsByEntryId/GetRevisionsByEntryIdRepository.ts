import { Result } from "@webiny/feature/api";
import { GetRevisionsByEntryIdRepository as RepositoryAbstraction } from "./abstractions.js";
import { EntryPersistenceError } from "~/domain/contentEntry/errors.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { GetRevisionsStorageOperation } from "~/features/shared/storageOperations/entry/GetRevisionsStorageOperation.js";
import { EntryFromStorageTransform } from "~/legacy/abstractions.js";
import { RuntimeTenant } from "~/features/runtimeTenant/abstractions.js";

/**
 * GetRevisionsByEntryIdRepository - Fetches all revisions for an entry from storage.
 * Returns array of entry revisions.
 */
class GetRevisionsByEntryIdRepositoryImpl implements RepositoryAbstraction.Interface {
    public constructor(
        private entryFromStorageTransform: EntryFromStorageTransform.Interface,
        private getRevisionsStorage: GetRevisionsStorageOperation.Interface,
        private runtimeTenant: RuntimeTenant.Interface
    ) {}

    public async execute<T extends CmsEntryValues = CmsEntryValues>(
        initialModel: CmsModel,
        entryId: string
    ): Promise<Result<CmsEntry<T>[], RepositoryAbstraction.Error>> {
        const model = this.runtimeTenant.assign(initialModel);

        try {
            const result = await this.getRevisionsStorage.execute<T>(model, {
                id: entryId
            });

            // Transform storage entries to domain entries
            const items = await Promise.all(
                result.map(async entry => {
                    return this.entryFromStorageTransform<T>(model, entry);
                })
            );

            return Result.ok(items);
        } catch (error) {
            return Result.fail(new EntryPersistenceError(error as Error));
        }
    }
}

export const GetRevisionsByEntryIdRepository = RepositoryAbstraction.createImplementation({
    implementation: GetRevisionsByEntryIdRepositoryImpl,
    dependencies: [EntryFromStorageTransform, GetRevisionsStorageOperation, RuntimeTenant]
});
