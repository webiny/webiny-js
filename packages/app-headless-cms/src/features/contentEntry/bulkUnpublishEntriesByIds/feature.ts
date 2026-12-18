import { createFeature } from "@webiny/feature/admin";
import { BulkUnpublishEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkUnpublishEntriesByIdsUseCase } from "./BulkUnpublishEntriesByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `UnpublishEntryRepository`, which `UnpublishEntryFeature`
 * registers, so register that feature too.
 */
export const BulkUnpublishEntriesByIdsFeature = createFeature({
    name: "CmsContentEntry/BulkUnpublishEntriesByIds",
    register(container) {
        container.register(BulkUnpublishEntriesByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
