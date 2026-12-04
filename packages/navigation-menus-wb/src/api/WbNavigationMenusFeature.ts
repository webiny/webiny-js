import { createFeature } from "@webiny/feature/api";
import { ListPublishedPagesByEntryIdsFeature } from "./features/ListPublishedPagesByEntryIds/feature.js";
import { WbPageNodeType } from "./nodeTypes/WbPageNodeType.js";

export const WbNavigationMenusFeature = createFeature({
    name: "NavigationMenusWb/Feature",
    register(container) {
        ListPublishedPagesByEntryIdsFeature.register(container);
        container.register(WbPageNodeType);
    }
});
