import { createFeature } from "@webiny/feature/admin";
import { BulkDuplicatePagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkDuplicatePagesByIdsUseCase } from "./BulkDuplicatePagesByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `DuplicatePageRepository`, which
 * `DuplicatePageFeature` registers, so register that feature too.
 */
export const BulkDuplicatePagesByIdsFeature = createFeature({
    name: "WebsiteBuilder/BulkDuplicatePagesByIds",
    register(container) {
        container.register(BulkDuplicatePagesByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
