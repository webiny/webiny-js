import { createFeature } from "@webiny/feature/admin";
import { BulkDeletePagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkDeletePagesByIdsUseCase } from "./BulkDeletePagesByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `DeletePageRepository`, which `DeletePageFeature`
 * registers, so register that feature too.
 */
export const BulkDeletePagesByIdsFeature = createFeature({
    name: "WebsiteBuilder/BulkDeletePagesByIds",
    register(container) {
        container.register(BulkDeletePagesByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
