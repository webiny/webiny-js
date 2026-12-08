import { Result } from "@webiny/feature/api";
import { EntryEventPublisher } from "~/features/contentEntry/EntryEventPublisher/index.js";
import { CreateEntryRevisionFromRepository } from "./abstractions.js";
import { CreateEntryRevisionFromUseCase as UseCaseAbstraction } from "./abstractions.js";
import { AccessControl } from "~/features/shared/abstractions.js";
import { GetRevisionByIdUseCase } from "~/features/contentEntry/GetRevisionById/index.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import type { CreateCmsEntryInput } from "~/types/index.js";
import type { CreateCmsEntryOptionsInput } from "~/types/index.js";
import { EntryRevisionAfterCreateEvent } from "./events.js";
import { EntryRevisionBeforeCreateEvent } from "./events.js";
import { EntryRevisionCreateErrorEvent } from "./events.js";
import { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import { EntryValidationError } from "~/domain/contentEntry/errors.js";
import { isSingletonModel } from "~/domain/contentModel/isSingletonModel.js";
import { isPublishingEnabled } from "~/domain/contentModel/isPublishingEnabled.js";
import { CreateEntryRevisionFromDataFactory } from "~/features/contentEntry/entryDataFactories/CreateEntryRevisionFromDataFactory/index.js";

class CreateEntryRevisionFromUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(
        private repository: CreateEntryRevisionFromRepository.Interface,
        private accessControl: AccessControl.Interface,
        private getRevisionById: GetRevisionByIdUseCase.Interface,
        private eventPublisher: EntryEventPublisher.Interface,
        private createEntryRevisionFromDataFactory: CreateEntryRevisionFromDataFactory.Interface
    ) {}

    async execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        sourceId: string,
        rawInput: CreateCmsEntryInput<T>,
        options?: CreateCmsEntryOptionsInput
    ): Promise<Result<CmsEntry<T>, UseCaseAbstraction.Error>> {
        const canAccess = await this.accessControl.canAccessEntry({ model, rwd: "w" });
        if (!canAccess) {
            return Result.fail(EntryNotAuthorizedError.fromModel(model));
        }

        if (isSingletonModel(model) && !isPublishingEnabled(model)) {
            return Result.fail(new EntryValidationError("Model does not support publishing."));
        }

        const originalResult = await this.getRevisionById.execute<T>(model, sourceId);

        if (originalResult.isFail()) {
            return Result.fail(originalResult.error);
        }

        const originalEntry = originalResult.value;

        // Security: write access must be checked against the source entry, not only against the
        // new revision (whose meta fields, e.g. createdBy, can come from input).
        // Singleton entries are shared by everyone who can access the model, so the
        // entry-level (owner) checks are skipped for them.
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

        const dataResult = await this.createEntryRevisionFromDataFactory.create<T>(
            sourceId,
            model,
            rawInput,
            originalEntry,
            options
        );
        if (dataResult.isFail()) {
            return Result.fail(dataResult.error);
        }
        const { entry, input } = dataResult.value;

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

        try {
            await this.eventPublisher.publish(
                new EntryRevisionBeforeCreateEvent({
                    entry,
                    model,
                    input,
                    original: originalEntry
                })
            );

            const result = await this.repository.execute<T>(model, entry);

            if (result.isFail()) {
                await this.eventPublisher.publish(
                    new EntryRevisionCreateErrorEvent({
                        entry,
                        model,
                        input,
                        original: originalEntry,
                        error: result.error
                    })
                );
                return Result.fail(result.error);
            }

            const createdEntry = result.value;

            await this.eventPublisher.publish(
                new EntryRevisionAfterCreateEvent({
                    entry: createdEntry,
                    model,
                    input,
                    original: originalEntry
                })
            );

            return Result.ok(createdEntry);
        } catch (error) {
            await this.eventPublisher.publish(
                new EntryRevisionCreateErrorEvent({
                    entry,
                    model,
                    input,
                    original: originalEntry,
                    error: error as Error
                })
            );
            return Result.fail(error as UseCaseAbstraction.Error);
        }
    }
}

export const CreateEntryRevisionFromUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateEntryRevisionFromUseCaseImpl,
    dependencies: [
        CreateEntryRevisionFromRepository,
        AccessControl,
        GetRevisionByIdUseCase,
        EntryEventPublisher,
        CreateEntryRevisionFromDataFactory
    ]
});
