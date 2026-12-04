import { createFeature } from "@webiny/feature/api";
import { ListNavigationModelsFeature } from "./features/ListNavigationModels/feature.js";
import { ListPublishedCmsEntriesByIdsFeature } from "./features/ListPublishedCmsEntriesByIds/feature.js";

export const CmsNavigationMenusFeature = createFeature({
    name: "NavigationMenusCms/Feature",
    register(container) {
        ListNavigationModelsFeature.register(container);
        ListPublishedCmsEntriesByIdsFeature.register(container);
    }
});
