import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import { EntryAfterDeleteEvent } from "~/features/contentEntry/events/EntryAfterDeleteEvent.js";
import {
    DeleteEntryRepository as RepositoryAbstraction,
    DeleteEntryGateway
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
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
