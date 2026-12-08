import { Result } from "@webiny/feature/api";
import { DeleteEntryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { MoveEntryToBinUseCase } from "./abstractions.js";
import { DeleteEntryRepository } from "./abstractions.js";
import { AccessControl } from "~/features/shared/abstractions.js";
import { GetLatestRevisionByEntryIdIncludingDeletedUseCase } from "~/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import type { CmsDeleteEntryOptions } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { EntryEventPublisher } from "~/features/contentEntry/EntryEventPublisher/index.js";
import { EntryBeforeDeleteEvent } from "./events.js";
import { EntryAfterDeleteEvent } from "./events.js";
import { EntryDeleteErrorEvent } from "./events.js";
import { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import { EntryValidationError } from "~/domain/contentEntry/errors.js";
import { isSingletonModel } from "~/domain/contentModel/isSingletonModel.js";

/**
 * DeleteEntryUseCase - Orchestrates permanent deletion of an entry.
 *
 * Responsibilities:
 * - Apply access control
 * - Get the entry to delete by ID
 * - Publish domain events
 * - Delegate to repository for storage operations
 */
class DeleteEntryUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(
        private moveEntryToBin: MoveEntryToBinUseCase.Interface,
        private repository: DeleteEntryRepository.Interface,
        private accessControl: AccessControl.Interface,
        private getLatestRevision: GetLatestRevisionByEntryIdIncludingDeletedUseCase.Interface,
        private eventPublisher: EntryEventPublisher.Interface
    ) {}

    async execute(
        model: CmsModel,
        id: string,
        options: CmsDeleteEntryOptions
    ): Promise<Result<void, UseCaseAbstraction.Error>> {
        if (isSingletonModel(model)) {
            return Result.fail(new EntryValidationError("Singleton entry cannot be deleted."));
        }

        const { permanently = true } = options;

        if (!permanently) {
            return this.moveEntryToBin.execute(model, id);
        }

        // Check access control
        const canAccess = await this.accessControl.canAccessEntry({ model, rwd: "d" });
        if (!canAccess) {
            return Result.fail(EntryNotAuthorizedError.fromModel(model));
        }

        // Get the entry to delete by ID
        const getResult = await this.getLatestRevision.execute(model, { id });

        if (getResult.isFail()) {
            return Result.fail(getResult.error);
        }

        const entryToDelete = getResult.value;

        // Check access control on the specific entry
        const canAccessEntry = await this.accessControl.canAccessEntry({
            model,
            entry: entryToDelete,
            rwd: "d"
        });

        if (!canAccessEntry) {
            return Result.fail(new EntryNotAuthorizedError());
        }

        try {
            // Publish before event
            await this.eventPublisher.publish(
                new EntryBeforeDeleteEvent({
                    entry: entryToDelete,
                    model,
                    permanent: true
                })
            );

            // Delegate to repository
            const result = await this.repository.execute(model, entryToDelete);

            if (result.isFail()) {
                await this.eventPublisher.publish(
                    new EntryDeleteErrorEvent({
                        entry: entryToDelete,
                        model,
                        permanent: true,
                        error: result.error
                    })
                );
                return Result.fail(result.error);
            }

            // Publish after event
            await this.eventPublisher.publish(
                new EntryAfterDeleteEvent({
                    entry: entryToDelete,
                    model,
                    permanent: true
                })
            );

            return Result.ok();
        } catch (error) {
            await this.eventPublisher.publish(
                new EntryDeleteErrorEvent({
                    entry: entryToDelete,
                    model,
                    permanent: true,
                    error: error as Error
                })
            );
            return Result.fail(error as any);
        }
    }
}

export const DeleteEntryUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteEntryUseCaseImpl,
    dependencies: [
        MoveEntryToBinUseCase,
        DeleteEntryRepository,
        AccessControl,
        GetLatestRevisionByEntryIdIncludingDeletedUseCase,
        EntryEventPublisher
    ]
});
