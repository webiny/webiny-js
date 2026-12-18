import { createFeature } from "@webiny/feature/admin";
import { BulkDeleteFilesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkDeleteFilesByIdsUseCase } from "./BulkDeleteFilesByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `DeleteFileRepository`, which `DeleteFileFeature`
 * registers, so register that feature too.
 */
export const BulkDeleteFilesByIdsFeature = createFeature({
    name: "FileManager/BulkDeleteFilesByIds",
    register(container) {
        container.register(BulkDeleteFilesByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
