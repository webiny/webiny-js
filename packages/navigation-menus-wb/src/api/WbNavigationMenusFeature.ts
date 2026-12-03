import { createFeature } from "@webiny/feature/api";
import { ListPublishedPagesByEntryIdsFeature } from "./features/ListPublishedPagesByEntryIds/feature.js";

export const WbNavigationMenusFeature = createFeature({
    name: "NavigationMenusWb/Feature",
    register(container) {
        ListPublishedPagesByEntryIdsFeature.register(container);
    }
});
