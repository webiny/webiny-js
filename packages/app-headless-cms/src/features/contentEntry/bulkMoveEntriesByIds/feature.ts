import { createFeature } from "@webiny/feature/admin";
import { BulkMoveEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkMoveEntriesByIdsUseCase } from "./BulkMoveEntriesByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `MoveEntryRepository`, which `MoveEntryFeature`
 * registers, so register that feature too.
 */
export const BulkMoveEntriesByIdsFeature = createFeature({
    name: "CmsContentEntry/BulkMoveEntriesByIds",
    register(container) {
        container.register(BulkMoveEntriesByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
