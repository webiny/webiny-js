import { createFeature } from "@webiny/feature/admin";
import { BulkUnpublishEntriesByQueryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkUnpublishEntriesByQueryUseCase } from "./BulkUnpublishEntriesByQueryUseCase.js";

/**
 * Registers the bulk use case only. It uses `BulkActionRepository`, which `BulkActionFeature`
 * registers, so register that feature too.
 */
export const BulkUnpublishEntriesByQueryFeature = createFeature({
    name: "CmsContentEntry/BulkUnpublishEntriesByQuery",
    register(container) {
        container.register(BulkUnpublishEntriesByQueryUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
