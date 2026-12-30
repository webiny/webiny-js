import { createFeature } from "@webiny/feature/api";
import { OnEntryPublishedHandler } from "./OnEntryPublishedHandler.js";
import { OnEntryUnpublishedHandler } from "./OnEntryUnpublishedHandler.js";
import { OnEntryRepublishedHandler } from "./OnEntryRepublishedHandler.js";
import { OnEntryDeletedHandler } from "./OnEntryDeletedHandler.js";
import { OnEntriesDeletedHandler } from "./OnEntriesDeletedHandler.js";
import { OnEntryRestoredHandler } from "./OnEntryRestoredHandler.js";
import { OnEntryRevisionDeletedHandler } from "./OnEntryRevisionDeletedHandler.js";
import { OnEntryMovedHandler } from "./OnEntryMovedHandler.js";

export const EntryEventsFeature = createFeature({
    name: "NavigationMenusCms/EntryEvents",
    register(container) {
        container.register(OnEntryPublishedHandler);
        container.register(OnEntryUnpublishedHandler);
        container.register(OnEntryRepublishedHandler);
        container.register(OnEntryDeletedHandler);
        container.register(OnEntriesDeletedHandler);
        container.register(OnEntryRestoredHandler);
        container.register(OnEntryRevisionDeletedHandler);
        container.register(OnEntryMovedHandler);
    }
});
