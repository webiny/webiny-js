import { createFeature } from "@webiny/feature/api";
import { RebuildAllMenusUseCase } from "./RebuildAllMenusUseCase.js";

export const RebuildAllMenusFeature = createFeature({
    name: "NavigationMenus/RebuildAllMenus",
    register(container) {
        container.register(RebuildAllMenusUseCase);
    }
});
