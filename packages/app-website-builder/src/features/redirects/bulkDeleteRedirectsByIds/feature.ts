import { createFeature } from "@webiny/feature/admin";
import { BulkDeleteRedirectsByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkDeleteRedirectsByIdsUseCase } from "./BulkDeleteRedirectsByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `DeleteRedirectRepository`, which
 * `DeleteRedirectFeature` registers, so register that feature too.
 */
export const BulkDeleteRedirectsByIdsFeature = createFeature({
    name: "WebsiteBuilder/BulkDeleteRedirectsByIds",
    register(container) {
        container.register(BulkDeleteRedirectsByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
