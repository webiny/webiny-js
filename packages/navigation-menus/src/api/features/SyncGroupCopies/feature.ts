import { createFeature } from "@webiny/feature/api";
import { SyncGroupCopies } from "./SyncGroupCopies.js";

export const SyncGroupCopiesFeature = createFeature({
    name: "NavigationMenus/SyncGroupCopies",
    register(container) {
        container.register(SyncGroupCopies);
    }
});
