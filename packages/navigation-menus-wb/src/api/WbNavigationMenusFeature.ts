import { createFeature } from "@webiny/feature/api";
import { ListPageTranslationsFeature } from "./features/ListPageTranslations/feature.js";
import { ListPublishedPagesByEntryIdsFeature } from "./features/ListPublishedPagesByEntryIds/feature.js";
import { ListPublishedPagesFeature } from "./features/ListPublishedPages/feature.js";
import { SearchNavigationPagesFeature } from "./features/SearchNavigationPages/feature.js";
import { GetNavigationPagesByEntryIdsFeature } from "./features/GetNavigationPagesByEntryIds/feature.js";
import { WbNavigationPagesSchema } from "./graphql/WbNavigationPagesSchema.js";
import { OnPagePublishedHandler } from "./handlers/OnPagePublishedHandler.js";
import { OnPageUnpublishedHandler } from "./handlers/OnPageUnpublishedHandler.js";
import { OnPageDeletedHandler } from "./handlers/OnPageDeletedHandler.js";
import { OnPageTrashedHandler } from "./handlers/OnPageTrashedHandler.js";
import { OnPageRestoredHandler } from "./handlers/OnPageRestoredHandler.js";
import { OnPageMovedHandler } from "./handlers/OnPageMovedHandler.js";
import { OnPageRevisionDeletedHandler } from "./handlers/OnPageRevisionDeletedHandler.js";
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
        container.register(OnPagePublishedHandler);
        container.register(OnPageUnpublishedHandler);
        container.register(OnPageDeletedHandler);
        container.register(OnPageTrashedHandler);
        container.register(OnPageRestoredHandler);
        container.register(OnPageMovedHandler);
        container.register(OnPageRevisionDeletedHandler);
    }
});
