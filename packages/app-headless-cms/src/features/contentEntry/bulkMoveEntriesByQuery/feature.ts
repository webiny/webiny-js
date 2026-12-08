import { createFeature } from "@webiny/feature/admin";
import { BulkMoveEntriesByQueryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkMoveEntriesByQueryUseCase } from "./BulkMoveEntriesByQueryUseCase.js";

/**
 * Registers the bulk use case only. It uses `BulkActionRepository`, which `BulkActionFeature`
 * registers, so register that feature too.
 */
export const BulkMoveEntriesByQueryFeature = createFeature({
    name: "CmsContentEntry/BulkMoveEntriesByQuery",
    register(container) {
        container.register(BulkMoveEntriesByQueryUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
