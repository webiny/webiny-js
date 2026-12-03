import { createFeature } from "@webiny/feature/api";
import { NavigationMenuWatchTrigger } from "./NavigationMenuWatchTrigger.js";

export const WatchTriggerFeature = createFeature({
    name: "NavigationMenus/WatchTrigger",
    register(container) {
        container.register(NavigationMenuWatchTrigger).inSingletonScope();
    }
});
