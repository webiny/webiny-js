import { createFeature } from "@webiny/feature/api";
import { SyncTargetFolderUseCase } from "./SyncTargetFolderUseCase.js";

export const SyncTargetFolderFeature = createFeature({
    name: "Workflows/SyncTargetFolder",
    register(container) {
        container.register(SyncTargetFolderUseCase);
    }
});
