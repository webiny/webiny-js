import { Result } from "@webiny/feature/api";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry";
import { createIdentifier } from "@webiny/utils";
import { UnlockEntryRepository as RepositoryAbstraction } from "./abstractions.js";
import { RecordLockingModelProvider } from "~/domain/abstractions.js";
import { LockRecordNotFoundError } from "~/domain/errors.js";
import { UnlockEntryError } from "~/domain/errors.js";
import { createLockRecordDatabaseId } from "~/utils/lockRecordDatabaseId.js";

class UnlockEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private modelProvider: RecordLockingModelProvider.Interface,
        private deleteEntry: DeleteEntryUseCase.Interface
    ) {}

    async delete(lockRecordId: string): Promise<Result<void, RepositoryAbstraction.Error>> {
        try {
            const model = await this.modelProvider.get();

            const entryId = createLockRecordDatabaseId(lockRecordId);
            const id = createIdentifier({
                id: entryId,
                version: 1
            });

            const result = await this.deleteEntry.execute(model, id, {
                permanently: true
            });

            if (result.isFail()) {
                if (result.error.code === "Cms/Entry/NotFound") {
                    return Result.fail(new LockRecordNotFoundError());
                }
                return Result.fail(new UnlockEntryError(result.error));
            }

            return Result.ok();
        } catch (error) {
            return Result.fail(new UnlockEntryError(error as Error));
        }
    }
}

export const UnlockEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: UnlockEntryRepositoryImpl,
    dependencies: [RecordLockingModelProvider, DeleteEntryUseCase]
});
