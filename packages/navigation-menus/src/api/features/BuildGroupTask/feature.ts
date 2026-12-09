import { createFeature } from "@webiny/feature/api";
import { BuildGroupTask } from "./BuildGroupTask.js";

export const BuildGroupTaskFeature = createFeature({
    name: "NavigationMenus/BuildGroupTask",
    register(container) {
        container.register(BuildGroupTask);
    }
});
