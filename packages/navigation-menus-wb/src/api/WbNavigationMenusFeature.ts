import { createFeature } from "@webiny/feature/api";
import { ListPageTranslationsFeature } from "./features/ListPageTranslations/feature.js";
import { ListPublishedPagesByEntryIdsFeature } from "./features/ListPublishedPagesByEntryIds/feature.js";
import { ListPublishedPagesFeature } from "./features/ListPublishedPages/feature.js";
import { WbPageListNodeType } from "./nodeTypes/WbPageListNodeType.js";
import { WbPageNodeType } from "./nodeTypes/WbPageNodeType.js";

export const WbNavigationMenusFeature = createFeature({
    name: "NavigationMenusWb/Feature",
    register(container) {
        ListPublishedPagesByEntryIdsFeature.register(container);
        ListPublishedPagesFeature.register(container);
        ListPageTranslationsFeature.register(container);
        container.register(WbPageNodeType);
        container.register(WbPageListNodeType);
    }
});
