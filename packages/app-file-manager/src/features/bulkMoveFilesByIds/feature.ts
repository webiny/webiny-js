import { createFeature } from "@webiny/feature/admin";
import { BulkMoveFilesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkMoveFilesByIdsUseCase } from "./BulkMoveFilesByIdsUseCase.js";

/**
 * Registers the bulk use case only. It uses `UpdateFileRepository`, which `UpdateFileFeature`
 * registers, so register that feature too.
 */
export const BulkMoveFilesByIdsFeature = createFeature({
    name: "FileManager/BulkMoveFilesByIds",
    register(container) {
        container.register(BulkMoveFilesByIdsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
