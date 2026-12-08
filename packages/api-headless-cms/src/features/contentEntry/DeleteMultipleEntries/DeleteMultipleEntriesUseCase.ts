import { Result } from "@webiny/feature/api";
import { EntryEventPublisher } from "~/features/contentEntry/EntryEventPublisher/index.js";
import { DeleteMultipleEntriesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeleteMultipleEntriesRepository } from "./abstractions.js";
import { AccessControl } from "~/features/shared/abstractions.js";
import { ListEntriesUseCase } from "~/features/contentEntry/ListEntries/abstractions.js";
import type { CmsModel } from "~/types/index.js";
import { EntryBeforeDeleteMultipleEvent } from "./events.js";
import { EntryAfterDeleteMultipleEvent } from "./events.js";
import { EntryDeleteMultipleErrorEvent } from "./events.js";
import { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import { EntryValidationError } from "~/domain/contentEntry/errors.js";
import { isSingletonModel } from "~/domain/contentModel/isSingletonModel.js";
import { parseIdentifier } from "@webiny/utils";
import WebinyError from "@webiny/error";
import { filterAsync } from "~/utils/filterAsync.js";

/**
 * DeleteMultipleEntriesUseCase - Orchestrates deleting multiple entries.
 *
 * Responsibilities:
 * - Validate max entries limit (50)
 * - Parse entry IDs to unique entry IDs
 * - Apply access control
 * - Fetch entries using ListEntries use case
 * - Filter entries by access control
 * - Publish domain events
 * - Delegate to repository for storage operations
 */
class DeleteMultipleEntriesUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(
        private repository: DeleteMultipleEntriesRepository.Interface,
        private accessControl: AccessControl.Interface,
        private listEntries: ListEntriesUseCase.Interface,
        private eventPublisher: EntryEventPublisher.Interface
    ) {}

    async execute(
        model: CmsModel,
        params: { entries: string[] }
    ): Promise<Result<Array<{ id: string }>, UseCaseAbstraction.Error>> {
        if (isSingletonModel(model)) {
            return Result.fail(new EntryValidationError("Singleton entry cannot be deleted."));
        }

        const { entries: input } = params;
        const maxDeletableEntries = 50;

        // Parse entry IDs to unique entry IDs
        const entryIdList = new Set<string>();
        for (const id of input) {
            const { id: entryId } = parseIdentifier(id);
            entryIdList.add(entryId);
        }
        const ids = Array.from(entryIdList);

        // Validate max entries limit
        if (ids.length > maxDeletableEntries) {
            return Result.fail(
                new WebinyError(
                    "Cannot delete more than 50 entries at once.",
                    "DELETE_ENTRIES_MAX",
                    {
                        entries: ids
                    }
                ) as any
            );
        }

        // Check access control
        const canAccess = await this.accessControl.canAccessEntry({ model, rwd: "d" });
        if (!canAccess) {
            return Result.fail(EntryNotAuthorizedError.fromModel(model));
        }

        // Fetch entries using ListEntries use case
        const listResult = await this.listEntries.execute(model, {
            where: {
                latest: true,
                entryId_in: ids
            },
            limit: maxDeletableEntries + 1
        });

        if (listResult.isFail()) {
            return Result.fail(listResult.error);
        }

        const { entries } = listResult.value;

        // Filter entries by access control (only delete entries user can delete).
        // Delete access is checked per entry: with several permission sets (e.g. read all, delete own),
        // read access to an entry does not mean the user can delete it.
        const accessibleEntries = await filterAsync(entries, async entry => {
            return this.accessControl.canAccessEntry({ model, entry, rwd: "d" });
        });

        const items = accessibleEntries.map(entry => entry.id);
        // The events describe what is deleted: only the entries the identity may access, not every
        // requested one.
        const deletedEntryIds = accessibleEntries.map(entry => entry.entryId);

        try {
            // Publish before event
            await this.eventPublisher.publish(
                new EntryBeforeDeleteMultipleEvent({
                    entries: accessibleEntries,
                    ids: deletedEntryIds,
                    model
                })
            );

            // Delegate to repository
            const result = await this.repository.execute(model, items);

            if (result.isFail()) {
                await this.eventPublisher.publish(
                    new EntryDeleteMultipleErrorEvent({
                        entries: accessibleEntries,
                        ids: deletedEntryIds,
                        model,
                        error: result.error
                    })
                );
                return Result.fail(result.error);
            }

            // Publish after event
            await this.eventPublisher.publish(
                new EntryAfterDeleteMultipleEvent({
                    entries: accessibleEntries,
                    ids: deletedEntryIds,
                    model
                })
            );

            return Result.ok(
                items.map(id => {
                    return { id };
                })
            );
        } catch (error) {
            await this.eventPublisher.publish(
                new EntryDeleteMultipleErrorEvent({
                    entries: accessibleEntries,
                    ids: deletedEntryIds,
                    model,
                    error: error as Error
                })
            );
            return Result.fail(error as any);
        }
    }
}

export const DeleteMultipleEntriesUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteMultipleEntriesUseCaseImpl,
    dependencies: [
        DeleteMultipleEntriesRepository,
        AccessControl,
        ListEntriesUseCase,
        EntryEventPublisher
    ]
});
