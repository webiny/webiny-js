import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import { EntryAfterDeleteEvent } from "~/features/contentEntry/events/EntryAfterDeleteEvent.js";
import { DeleteEntryRepository as RepositoryAbstraction } from "./abstractions.js";
import { DeleteEntryGateway } from "./abstractions.js";

class DeleteEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private gateway: DeleteEntryGateway.Interface,
        private eventPublisher: EventPublisher.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const cache = this.cacheProvider.get(params.model.modelId);
        cache.removeItems(item => item.id === params.id || item.entryId === params.id);

        const entryId = params.id.includes("#") ? params.id.split("#")[0] : params.id;
        await this.eventPublisher.publish(
            new EntryAfterDeleteEvent({ model: params.model, id: params.id, entryId })
        );

        return Result.ok();
    }
}

export const DeleteEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteEntryRepositoryImpl,
    dependencies: [ContentEntriesCacheProvider, DeleteEntryGateway, EventPublisher]
});
