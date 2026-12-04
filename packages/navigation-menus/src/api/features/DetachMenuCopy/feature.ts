import { createFeature } from "@webiny/feature/api";
import { DetachMenuCopyUseCase } from "./DetachMenuCopyUseCase.js";

export const DetachMenuCopyFeature = createFeature({
    name: "NavigationMenus/DetachMenuCopy",
    register(container) {
        container.register(DetachMenuCopyUseCase);
    }
});
