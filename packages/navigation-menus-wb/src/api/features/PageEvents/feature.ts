import { createFeature } from "@webiny/feature/api";
import { OnPagePublishedHandler } from "./OnPagePublishedHandler.js";
import { OnPageUnpublishedHandler } from "./OnPageUnpublishedHandler.js";
import { OnPageDeletedHandler } from "./OnPageDeletedHandler.js";
import { OnPageTrashedHandler } from "./OnPageTrashedHandler.js";
import { OnPageRestoredHandler } from "./OnPageRestoredHandler.js";
import { OnPageMovedHandler } from "./OnPageMovedHandler.js";
import { OnPageRevisionDeletedHandler } from "./OnPageRevisionDeletedHandler.js";

export const PageEventsFeature = createFeature({
    name: "NavigationMenusWb/PageEvents",
    register(container) {
        container.register(OnPagePublishedHandler);
        container.register(OnPageUnpublishedHandler);
        container.register(OnPageDeletedHandler);
        container.register(OnPageTrashedHandler);
        container.register(OnPageRestoredHandler);
        container.register(OnPageMovedHandler);
        container.register(OnPageRevisionDeletedHandler);
    }
});
