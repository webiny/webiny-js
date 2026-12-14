import { createFeature } from "@webiny/feature/admin";
import { BulkPublishEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkPublishEntriesByIdsUseCase } from "./BulkPublishEntriesByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `PublishEntryRepository`, which `PublishEntryFeature`
 * registers, so register that feature too.
 */
export const BulkPublishEntriesByIdsFeature = createFeature({
    name: "CmsContentEntry/BulkPublishEntriesByIds",
    register(container) {
        container.register(BulkPublishEntriesByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
