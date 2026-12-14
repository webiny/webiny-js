import { createFeature } from "@webiny/feature/admin";
import { BulkMoveRedirectsByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkMoveRedirectsByIdsUseCase } from "./BulkMoveRedirectsByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `MoveRedirectRepository`, which `MoveRedirectFeature`
 * registers, so register that feature too.
 */
export const BulkMoveRedirectsByIdsFeature = createFeature({
    name: "WebsiteBuilder/BulkMoveRedirectsByIds",
    register(container) {
        container.register(BulkMoveRedirectsByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
