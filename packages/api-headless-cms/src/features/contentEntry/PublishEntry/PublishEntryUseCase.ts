import { Result } from "@webiny/feature/api";
import { EntryEventPublisher } from "~/features/contentEntry/EntryEventPublisher/index.js";
import { PublishEntryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { type IPublishEntryUseCaseOptions } from "./abstractions.js";
import { PublishEntryRepository } from "./abstractions.js";
import { AccessControl } from "~/features/shared/abstractions.js";
import { GetRevisionByIdUseCase } from "~/features/contentEntry/GetRevisionById/index.js";
import type { CmsEntry } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import { EntryBeforePublishEvent } from "./events.js";
import { EntryAfterPublishEvent } from "./events.js";
import { EntryPublishErrorEvent } from "./events.js";
import { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { EntryValidationError } from "~/domain/contentEntry/errors.js";
import { isSingletonModel } from "~/domain/contentModel/isSingletonModel.js";
import { isPublishingEnabled } from "~/domain/contentModel/isPublishingEnabled.js";
import { CreatePublishEntryDataFactory } from "~/features/contentEntry/entryDataFactories/CreatePublishEntryDataFactory/index.js";

class PublishEntryUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(
        private repository: PublishEntryRepository.Interface,
        private accessControl: AccessControl.Interface,
        private getRevisionById: GetRevisionByIdUseCase.Interface,
        private eventPublisher: EntryEventPublisher.Interface,
        private createPublishEntryDataFactory: CreatePublishEntryDataFactory.Interface
    ) {}

    async execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        id: string,
        options?: IPublishEntryUseCaseOptions<T>
    ): Promise<Result<CmsEntry<T>, UseCaseAbstraction.Error>> {
        const canAccess = await this.accessControl.canAccessEntry({ model, pw: "p" });
        if (!canAccess) {
            return Result.fail(EntryNotAuthorizedError.fromModel(model));
        }

        if (isSingletonModel(model) && !isPublishingEnabled(model)) {
            return Result.fail(new EntryValidationError("Model does not support publishing."));
        }

        const result = await this.getRevisionById.execute<T>(model, id);

        if (result.isFail()) {
            return Result.fail(new EntryNotFoundError(id));
        }

        const originalEntry = result.value;

        // Singleton entries are shared by everyone who can access the model, so the
        // entry-level (owner) check is skipped for them.
        if (!isSingletonModel(model)) {
            const canAccessEntry = await this.accessControl.canAccessEntry({
                model,
                entry: originalEntry,
                pw: "p"
            });

            if (!canAccessEntry) {
                return Result.fail(EntryNotAuthorizedError.fromModel(model));
            }
        }

        const source = options?.values
            ? { ...originalEntry, values: options.values }
            : originalEntry;
        const dataResult = await this.createPublishEntryDataFactory.create<T>(model, source);
        if (dataResult.isFail()) {
            return Result.fail(dataResult.error);
        }
        const { entry } = dataResult.value;

        try {
            await this.eventPublisher.publish(
                new EntryBeforePublishEvent({
                    entry,
                    original: originalEntry,
                    model
                })
            );

            const repositoryResult = await this.repository.execute(model, entry);

            if (repositoryResult.isFail()) {
                await this.eventPublisher.publish(
                    new EntryPublishErrorEvent({
                        entry,
                        original: originalEntry,
                        model,
                        error: repositoryResult.error
                    })
                );
                return Result.fail(repositoryResult.error);
            }

            const publishedEntry = repositoryResult.value;

            await this.eventPublisher.publish(
                new EntryAfterPublishEvent({
                    entry: publishedEntry,
                    original: originalEntry,
                    model
                })
            );

            return Result.ok(entry);
        } catch (error) {
            await this.eventPublisher.publish(
                new EntryPublishErrorEvent({
                    entry,
                    original: originalEntry,
                    model,
                    error: error as Error
                })
            );
            return Result.fail(error as UseCaseAbstraction.Error);
        }
    }
}

export const PublishEntryUseCase = UseCaseAbstraction.createImplementation({
    implementation: PublishEntryUseCaseImpl,
    dependencies: [
        PublishEntryRepository,
        AccessControl,
        GetRevisionByIdUseCase,
        EntryEventPublisher,
        CreatePublishEntryDataFactory
    ]
});
