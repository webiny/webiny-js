import { createDecorator } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { DeleteEntryUseCase } from "../abstractions.js";
import { DeleteEntryStorageOperation } from "~/features/shared/storageOperations/entry/DeleteEntryStorageOperation.js";
import { GetLatestRevisionByEntryIdStorageOperation } from "~/features/shared/storageOperations/entry/GetLatestRevisionByEntryIdStorageOperation.js";
import { AccessControl } from "~/features/shared/abstractions.js";
import { RuntimeTenant } from "~/features/runtimeTenant/abstractions.js";
import type { CmsModel } from "~/types/index.js";
import type { CmsDeleteEntryOptions } from "~/types/index.js";
import { parseIdentifier } from "@webiny/utils";
import { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import { EntryPersistenceError } from "~/domain/contentEntry/errors.js";

/**
 * Handles force delete logic for cleanup scenarios.
 *
 * When force=true and entry doesn't exist, this decorator directly calls storage
 * operations to clean up any orphaned records (e.g., in Elasticsearch when DynamoDB
 * record is already deleted).
 */
class ForceDeleteDecoratorImpl implements DeleteEntryUseCase.Interface {
    public constructor(
        private deleteEntryStorage: DeleteEntryStorageOperation.Interface,
        private getLatestRevisionByEntryIdStorage: GetLatestRevisionByEntryIdStorageOperation.Interface,
        private accessControl: AccessControl.Interface,
        private runtimeTenant: RuntimeTenant.Interface,
        private decoratee: DeleteEntryUseCase.Interface
    ) {}

    async execute(
        model: CmsModel,
        id: string,
        options: CmsDeleteEntryOptions = {}
    ): Promise<Result<void, DeleteEntryUseCase.Error>> {
        const { force = false } = options;

        const result = await this.decoratee.execute(model, id, options);

        if (force && result.isFail() && result.error.code === "Cms/Entry/NotFound") {
            const { id: entryId } = parseIdentifier(id);

            const canForceDelete = await this.canForceDelete(model, entryId);
            if (!canForceDelete) {
                return Result.fail(new EntryNotAuthorizedError());
            }

            try {
                // Not the nicest way to do it, but we need to revisit storage operations anyway.
                await this.deleteEntryStorage.execute(model, {
                    entry: {
                        id,
                        entryId
                    }
                } as any);

                return Result.ok();
            } catch (error) {
                return Result.fail(new EntryPersistenceError(error as Error));
            }
        }

        return result;
    }

    /**
     * Force delete bypasses the use case, so check delete access here. If a record still exists
     * (for example an entry in the bin), the caller must be allowed to delete it. If nothing is
     * left, ownership can't be checked, so an "own entries only" caller is refused.
     */
    private async canForceDelete(model: CmsModel, entryId: string): Promise<boolean> {
        const existing = await this.getLatestRevisionByEntryIdStorage.execute(
            this.runtimeTenant.assign(model),
            { id: entryId }
        );
        if (existing) {
            return this.accessControl.canAccessEntry({ model, entry: existing, rwd: "d" });
        }
        const canDelete = await this.accessControl.canAccessEntry({ model, rwd: "d" });
        if (!canDelete) {
            return false;
        }
        return !(await this.accessControl.canAccessOnlyOwnedEntries({ model }));
    }
}

export const ForceDeleteDecorator = createDecorator({
    abstraction: DeleteEntryUseCase,
    decorator: ForceDeleteDecoratorImpl,
    dependencies: [
        DeleteEntryStorageOperation,
        GetLatestRevisionByEntryIdStorageOperation,
        AccessControl,
        RuntimeTenant
    ]
});
