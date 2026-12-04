import { createFeature } from "@webiny/feature/api";
import { PrepareMenuCopy } from "./PrepareMenuCopy.js";

export const PrepareMenuCopyFeature = createFeature({
    name: "NavigationMenus/PrepareMenuCopy",
    register(container) {
        container.register(PrepareMenuCopy);
    }
});
