import { createFeature } from "@webiny/feature/admin";
import { BulkUnpublishPagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkUnpublishPagesByIdsUseCase } from "./BulkUnpublishPagesByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `UnpublishPageRepository`, which
 * `UnpublishPageFeature` registers, so register that feature too.
 */
export const BulkUnpublishPagesByIdsFeature = createFeature({
    name: "WebsiteBuilder/BulkUnpublishPagesByIds",
    register(container) {
        container.register(BulkUnpublishPagesByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
