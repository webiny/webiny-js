import { createFeature } from "@webiny/feature/admin";
import { BulkPublishPagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkPublishPagesByIdsUseCase } from "./BulkPublishPagesByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `PublishPageRepository`, which `PublishPageFeature`
 * registers, so register that feature too.
 */
export const BulkPublishPagesByIdsFeature = createFeature({
    name: "WebsiteBuilder/BulkPublishPagesByIds",
    register(container) {
        container.register(BulkPublishPagesByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
