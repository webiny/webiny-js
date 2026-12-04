import { createFeature } from "@webiny/feature/api";
import { SyncMenuCopyUseCase } from "./SyncMenuCopyUseCase.js";

export const SyncMenuCopyFeature = createFeature({
    name: "NavigationMenus/SyncMenuCopy",
    register(container) {
        container.register(SyncMenuCopyUseCase);
    }
});
