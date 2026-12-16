import { createFeature } from "@webiny/feature/api";
import { MenuBuilder } from "./MenuBuilder.js";

export const MenuBuilderFeature = createFeature({
    name: "NavigationMenus/MenuBuilder",
    register(container) {
        container.register(MenuBuilder);
    }
});
