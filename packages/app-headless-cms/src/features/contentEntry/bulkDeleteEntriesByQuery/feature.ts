import { createFeature } from "@webiny/feature/admin";
import { BulkDeleteEntriesByQueryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkDeleteEntriesByQueryUseCase } from "./BulkDeleteEntriesByQueryUseCase.js";

/**
 * Registers the bulk use case only. It uses `BulkActionRepository`, which `BulkActionFeature`
 * registers, so register that feature too.
 */
export const BulkDeleteEntriesByQueryFeature = createFeature({
    name: "CmsContentEntry/BulkDeleteEntriesByQuery",
    register(container) {
        container.register(BulkDeleteEntriesByQueryUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
