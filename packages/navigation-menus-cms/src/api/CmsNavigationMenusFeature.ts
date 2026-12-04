import { createFeature } from "@webiny/feature/api";
import { ListNavigationModelsFeature } from "./features/ListNavigationModels/feature.js";

export const CmsNavigationMenusFeature = createFeature({
    name: "NavigationMenusCms/Feature",
    register(container) {
        ListNavigationModelsFeature.register(container);
    }
});
