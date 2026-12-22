import { CleanupTaskSubtreeUseCase } from "@webiny/background-tasks/api/features/CleanupTaskSubtree/index.js";

export const NoopCleanupTaskSubtree: CleanupTaskSubtreeUseCase.Interface = {
    execute: async () => undefined
};
