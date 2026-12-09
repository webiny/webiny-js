import { createFeature } from "@webiny/feature/api";
import { DuplicateGroupTask } from "./DuplicateGroupTask.js";

export const DuplicateGroupTaskFeature = createFeature({
    name: "NavigationMenus/DuplicateGroupTask",
    register(container) {
        container.register(DuplicateGroupTask);
    }
});
