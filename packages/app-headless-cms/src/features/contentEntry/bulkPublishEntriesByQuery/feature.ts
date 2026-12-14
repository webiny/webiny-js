import { createFeature } from "@webiny/feature/admin";
import { BulkPublishEntriesByQueryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkPublishEntriesByQueryUseCase } from "./BulkPublishEntriesByQueryUseCase.js";

/**
 * Registers the bulk use case only. It uses `BulkActionRepository`, which `BulkActionFeature`
 * registers, so register that feature too.
 */
export const BulkPublishEntriesByQueryFeature = createFeature({
    name: "CmsContentEntry/BulkPublishEntriesByQuery",
    register(container) {
        container.register(BulkPublishEntriesByQueryUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
