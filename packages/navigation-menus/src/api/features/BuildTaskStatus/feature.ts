import { createFeature } from "@webiny/feature/api";
import { BuildTaskStatus } from "./BuildTaskStatus.js";

export const BuildTaskStatusFeature = createFeature({
    name: "NavigationMenus/BuildTaskStatus",
    register(container) {
        container.register(BuildTaskStatus).inSingletonScope();
    }
});
