import { createFeature } from "@webiny/feature/api";
import { GroupWatches } from "./GroupWatches.js";

export const GroupWatchesFeature = createFeature({
    name: "NavigationMenus/GroupWatches",
    register(container) {
        container.register(GroupWatches).inSingletonScope();
    }
});
