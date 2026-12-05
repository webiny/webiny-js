import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import type { CmsContentEntry } from "~/types.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import { EntryAfterCreateEvent } from "~/features/contentEntry/events/EntryAfterCreateEvent.js";
import {
    CreateEntryRepository as RepositoryAbstraction,
    CreateEntryGateway
} from "./abstractions.js";

class CreateEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private gateway: CreateEntryGateway.Interface,
        private eventPublisher: EventPublisher.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let entry: CmsContentEntry;
        try {
            entry = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        const cache = this.cacheProvider.get(params.model.modelId);
        cache.addItems([entry]);

        await this.eventPublisher.publish(
            new EntryAfterCreateEvent({ entry, model: params.model })
        );

        return Result.ok(entry);
    }
}

export const CreateEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateEntryRepositoryImpl,
    dependencies: [ContentEntriesCacheProvider, CreateEntryGateway, EventPublisher]
});
