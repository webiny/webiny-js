import { createFeature } from "@webiny/feature/api";
import { RebuildAllTask } from "./RebuildAllTask.js";

export const RebuildAllTaskFeature = createFeature({
    name: "NavigationMenus/RebuildAllTask",
    register(container) {
        container.register(RebuildAllTask);
    }
});
