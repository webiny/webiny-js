import { createFeature } from "@webiny/feature/api";
import { PreviewListNodesUseCase } from "./PreviewListNodesUseCase.js";

export const PreviewListNodesFeature = createFeature({
    name: "NavigationMenus/PreviewListNodes",
    register(container) {
        container.register(PreviewListNodesUseCase);
    }
});
