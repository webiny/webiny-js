import { createFeature } from "@webiny/feature/api";
import { NavigationMenuPermissionsFeature } from "./features/NavigationMenuPermissions/feature.js";

export const NavigationMenusFeature = createFeature({
    name: "NavigationMenus",
    register(container) {
        NavigationMenuPermissionsFeature.register(container);
    }
});
