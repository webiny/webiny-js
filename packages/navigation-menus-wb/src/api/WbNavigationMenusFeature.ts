import { createFeature } from "@webiny/feature/api";
import { ListPageTranslationsFeature } from "./features/ListPageTranslations/feature.js";
import { ListPublishedPagesByEntryIdsFeature } from "./features/ListPublishedPagesByEntryIds/feature.js";
import { ListPublishedPagesFeature } from "./features/ListPublishedPages/feature.js";
import { SearchNavigationPagesFeature } from "./features/SearchNavigationPages/feature.js";
import { GetNavigationPagesByEntryIdsFeature } from "./features/GetNavigationPagesByEntryIds/feature.js";
import { WbNavigationPagesSchema } from "./graphql/WbNavigationPagesSchema.js";
import { PageEventsFeature } from "./features/PageEvents/feature.js";
import { WbPageListNodeType } from "./nodeTypes/WbPageListNodeType.js";
import { WbPageNodeType } from "./nodeTypes/WbPageNodeType.js";

export const WbNavigationMenusFeature = createFeature({
    name: "NavigationMenusWb/Feature",
    register(container) {
        ListPublishedPagesByEntryIdsFeature.register(container);
        ListPublishedPagesFeature.register(container);
        ListPageTranslationsFeature.register(container);
        SearchNavigationPagesFeature.register(container);
        GetNavigationPagesByEntryIdsFeature.register(container);
        container.register(WbNavigationPagesSchema);
        container.register(WbPageNodeType);
        container.register(WbPageListNodeType);
        PageEventsFeature.register(container);
    }
});
