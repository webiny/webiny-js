import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import type { CmsContentEntry } from "~/types.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import { EntryAfterUpdateEvent } from "~/features/contentEntry/events/EntryAfterUpdateEvent.js";
import { UpdateEntryRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdateEntryGateway } from "./abstractions.js";

class UpdateEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private gateway: UpdateEntryGateway.Interface,
        private eventPublisher: EventPublisher.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let entry: CmsContentEntry | null;
        try {
            entry = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!entry) {
            return Result.fail(new EntryNotFoundError(params.revisionId));
        }

        const cache = this.cacheProvider.get(params.model.modelId);
        cache.addItems([entry]);

        await this.eventPublisher.publish(
            new EntryAfterUpdateEvent({ entry, model: params.model })
        );

        return Result.ok(entry);
    }
}

export const UpdateEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateEntryRepositoryImpl,
    dependencies: [ContentEntriesCacheProvider, UpdateEntryGateway, EventPublisher]
});
