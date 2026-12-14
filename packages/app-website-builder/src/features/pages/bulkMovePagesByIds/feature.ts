import { createFeature } from "@webiny/feature/admin";
import { BulkMovePagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkMovePagesByIdsUseCase } from "./BulkMovePagesByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `MovePageRepository`, which `MovePageFeature`
 * registers, so register that feature too.
 */
export const BulkMovePagesByIdsFeature = createFeature({
    name: "WebsiteBuilder/BulkMovePagesByIds",
    register(container) {
        container.register(BulkMovePagesByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
