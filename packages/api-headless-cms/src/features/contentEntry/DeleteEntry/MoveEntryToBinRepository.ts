import { Result } from "@webiny/feature/api";
import { MoveEntryToBinRepository as RepositoryAbstraction } from "./abstractions.js";
import { EntryPersistenceError } from "~/domain/contentEntry/errors.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { MoveToBinStorageOperation } from "~/features/shared/storageOperations/entry/MoveToBinStorageOperation.js";
import { EntryToStorageTransform } from "~/legacy/abstractions.js";
import { RuntimeTenant } from "~/features/runtimeTenant/abstractions.js";

/**
 * MoveEntryToBinRepository - Handles storage operations for soft deleting entries.
 */
class MoveEntryToBinRepositoryImpl implements RepositoryAbstraction.Interface {
    public constructor(
        private entryToStorageTransform: EntryToStorageTransform.Interface,
        private moveToBinStorage: MoveToBinStorageOperation.Interface,
        private runtimeTenant: RuntimeTenant.Interface
    ) {}

    async execute(params: {
        model: CmsModel;
        entry: CmsEntry;
    }): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = this.runtimeTenant.assign(params.model);
        const entry = this.runtimeTenant.assign(params.entry);

        try {
            const storageEntry = await this.entryToStorageTransform(model, entry);

            await this.moveToBinStorage.execute(model, {
                entry,
                storageEntry
            });

            return Result.ok();
        } catch (error) {
            return Result.fail(new EntryPersistenceError(error as Error));
        }
    }
}

export const MoveEntryToBinRepository = RepositoryAbstraction.createImplementation({
    implementation: MoveEntryToBinRepositoryImpl,
    dependencies: [EntryToStorageTransform, MoveToBinStorageOperation, RuntimeTenant]
});
