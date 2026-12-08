import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import type { CmsContentEntry } from "~/types.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import { EntryAfterCreateEvent } from "~/features/contentEntry/events/EntryAfterCreateEvent.js";
import { DuplicateEntryRepository as RepositoryAbstraction } from "./abstractions.js";
import { DuplicateEntryGateway } from "./abstractions.js";

class DuplicateEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private gateway: DuplicateEntryGateway.Interface,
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

        // Duplicating results in a brand-new entry, so we notify the same listeners as on create.
        await this.eventPublisher.publish(
            new EntryAfterCreateEvent({ entry, model: params.model })
        );

        return Result.ok(entry);
    }
}

export const DuplicateEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: DuplicateEntryRepositoryImpl,
    dependencies: [ContentEntriesCacheProvider, DuplicateEntryGateway, EventPublisher]
});
