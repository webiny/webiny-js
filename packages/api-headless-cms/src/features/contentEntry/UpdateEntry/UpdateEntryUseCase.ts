import { Result } from "@webiny/feature/api";
import { UpdateEntryRepository } from "./abstractions.js";
import { UpdateEntryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { EntryEventPublisher } from "~/features/contentEntry/EntryEventPublisher/index.js";
import { EntryAfterUpdateEvent } from "./events.js";
import { EntryBeforeUpdateEvent } from "./events.js";
import { AccessControl } from "~/features/shared/abstractions.js";
import { GetRevisionByIdUseCase } from "~/features/contentEntry/GetRevisionById/abstractions.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import type { UpdateCmsEntryInput } from "~/types/index.js";
import type { UpdateCmsEntryOptionsInput } from "~/types/index.js";
import { EntryLockedError } from "~/domain/contentEntry/errors.js";
import { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import { isSingletonModel } from "~/domain/contentModel/isSingletonModel.js";
import { isPublishingEnabled } from "~/domain/contentModel/isPublishingEnabled.js";
import { parseIdentifier } from "@webiny/utils";
import { UpdateEntryDataFactory } from "~/features/contentEntry/entryDataFactories/UpdateEntryDataFactory/index.js";

class UpdateEntryUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(
        private eventPublisher: EntryEventPublisher.Interface,
        private repository: UpdateEntryRepository.Interface,
        private accessControl: AccessControl.Interface,
        private getRevisionByIdUseCase: GetRevisionByIdUseCase.Interface,
        private updateEntryDataFactory: UpdateEntryDataFactory.Interface
    ) {}

    async execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        id: string,
        rawInput: UpdateCmsEntryInput<T>,
        options?: UpdateCmsEntryOptionsInput
    ): Promise<Result<CmsEntry<T>, UseCaseAbstraction.Error>> {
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

            // An untagged singleton has no publishing, so a `#0001` published before the tag was
            // removed stays editable.
            const skipLockCheck =
                isSingletonModel(model) &&
                !isPublishingEnabled(model) &&
                parseIdentifier(id).version === 1;

            if (originalEntry.locked && !skipLockCheck) {
                return Result.fail(new EntryLockedError());
            }

            // Security: write access must be checked against the entry as it is now, not only
            // against the updated entry (whose meta fields, e.g. createdBy, can come from input).
            if (!isSingletonModel(model)) {
                const canWriteOriginal = await this.accessControl.canAccessEntry({
                    model,
                    entry: originalEntry,
                    rwd: "w"
                });
                if (!canWriteOriginal) {
                    return Result.fail(EntryNotAuthorizedError.fromModel(model));
                }
            }

            const dataResult = await this.updateEntryDataFactory.create<T>(
                model,
                rawInput,
                originalEntry,
                options
            );
            if (dataResult.isFail()) {
                return Result.fail(dataResult.error);
            }
            const { entry, input } = dataResult.value;

            // Singleton entries are shared by everyone who can access the model, so the
            // entry-level (owner) check is skipped for them.
            if (!isSingletonModel(model)) {
                const canAccessEntry = await this.accessControl.canAccessEntry({
                    model,
                    entry,
                    rwd: "w"
                });

                if (!canAccessEntry) {
                    return Result.fail(EntryNotAuthorizedError.fromModel(model));
                }
            }

            await this.eventPublisher.publish(
                new EntryBeforeUpdateEvent({ entry, original: originalEntry, input, model })
            );

            const updateResult = await this.repository.execute(model, entry);
            if (updateResult.isFail()) {
                return Result.fail(updateResult.error);
            }

            await this.eventPublisher.publish(
                new EntryAfterUpdateEvent({
                    entry,
                    original: originalEntry,
                    input,
                    model
                })
            );

            return Result.ok(entry);
        } catch (error) {
            return Result.fail(error as UseCaseAbstraction.Error);
        }
    }
}

export const UpdateEntryUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateEntryUseCaseImpl,
    dependencies: [
        EntryEventPublisher,
        UpdateEntryRepository,
        AccessControl,
        GetRevisionByIdUseCase,
        UpdateEntryDataFactory
    ]
});
