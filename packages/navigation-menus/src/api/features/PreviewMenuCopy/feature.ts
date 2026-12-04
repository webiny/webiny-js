import { createFeature } from "@webiny/feature/api";
import { PreviewMenuCopyUseCase } from "./PreviewMenuCopyUseCase.js";

export const PreviewMenuCopyFeature = createFeature({
    name: "NavigationMenus/PreviewMenuCopy",
    register(container) {
        container.register(PreviewMenuCopyUseCase);
    }
});
