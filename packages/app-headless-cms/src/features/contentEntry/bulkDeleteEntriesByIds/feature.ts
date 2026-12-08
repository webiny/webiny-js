import { createFeature } from "@webiny/feature/admin";
import { BulkDeleteEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkDeleteEntriesByIdsUseCase } from "./BulkDeleteEntriesByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `DeleteEntryRepository`, which `DeleteEntryFeature`
 * registers, so register that feature too.
 */
export const BulkDeleteEntriesByIdsFeature = createFeature({
    name: "CmsContentEntry/BulkDeleteEntriesByIds",
    register(container) {
        container.register(BulkDeleteEntriesByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
