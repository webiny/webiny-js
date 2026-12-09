import { createFeature } from "@webiny/feature/api";
import { MenuBuilder } from "./MenuBuilder.js";

export const MenuBuilderFeature = createFeature({
    name: "MenuBuilder",
    register(container) {
        container.register(MenuBuilder);
    }
});
