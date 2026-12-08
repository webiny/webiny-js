import { Result } from "@webiny/feature/api";
import { UpdateRevisionDescriptionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { EntryEventPublisher } from "~/features/contentEntry/EntryEventPublisher/index.js";
import { EntryAfterUpdateRevisionDescriptionEvent } from "./events.js";
import { EntryBeforeUpdateRevisionDescriptionEvent } from "./events.js";
import { AccessControl } from "~/features/shared/abstractions.js";
import { GetRevisionByIdUseCase } from "~/features/contentEntry/GetRevisionById/abstractions.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import { isSingletonModel } from "~/domain/contentModel/isSingletonModel.js";
import { UpdateEntryRepository } from "../UpdateEntry/index.js";

class UpdateRevisionDescriptionUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(
        private eventPublisher: EntryEventPublisher.Interface,
        private repository: UpdateEntryRepository.Interface,
        private accessControl: AccessControl.Interface,
        private getRevisionByIdUseCase: GetRevisionByIdUseCase.Interface
    ) {}

    async execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        id: string,
        revisionDescription: string | undefined
    ): Promise<Result<CmsEntry<T>, UseCaseAbstraction.Error>> {
        // Check initial access control
        const canAccess = await this.accessControl.canAccessEntry({ model, rwd: "w" });
        if (!canAccess) {
            return Result.fail(EntryNotAuthorizedError.fromModel(model));
        }

        try {
            const result = await this.getRevisionByIdUseCase.execute<T>(model, id);

            if (result.isFail()) {
                return Result.fail(result.error);
            }

            const originalEntry = result.value;

            const entry = {
                ...originalEntry,
                revisionDescription
            };

            // Singleton entries are shared by everyone who can access the model, so the
            // entry-level (owner) check is skipped for them.
            if (!isSingletonModel(model)) {
                // Apply access control on the updated entry
                const canAccessEntry = await this.accessControl.canAccessEntry({
                    model,
                    entry,
                    rwd: "w"
                });

                if (!canAccessEntry) {
                    return Result.fail(EntryNotAuthorizedError.fromModel(model));
                }
            }

            // Publish before event
            await this.eventPublisher.publish(
                new EntryBeforeUpdateRevisionDescriptionEvent({
                    entry,
                    original: originalEntry,
                    revisionDescription,
                    model
                })
            );

            // Persist updated entry
            const updateResult = await this.repository.execute(model, entry);
            if (updateResult.isFail()) {
                return Result.fail(updateResult.error);
            }

            // Publish after event
            await this.eventPublisher.publish(
                new EntryAfterUpdateRevisionDescriptionEvent({
                    entry,
                    original: originalEntry,
                    revisionDescription,
                    model
                })
            );

            return Result.ok(entry);
        } catch (error) {
            // Handle errors from createUpdateEntryData or other operations
            return Result.fail(error as UseCaseAbstraction.Error);
        }
    }
}

export const UpdateRevisionDescriptionUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateRevisionDescriptionUseCaseImpl,
    dependencies: [
        EntryEventPublisher,
        UpdateEntryRepository,
        AccessControl,
        GetRevisionByIdUseCase
    ]
});
