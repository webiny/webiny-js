import { createFeature } from "@webiny/feature/api";
import { MenuTreeValidator } from "./MenuTreeValidator.js";

export const MenuTreeValidatorFeature = createFeature({
    name: "NavigationMenus/MenuTreeValidator",
    register(container) {
        container.register(MenuTreeValidator);
    }
});
