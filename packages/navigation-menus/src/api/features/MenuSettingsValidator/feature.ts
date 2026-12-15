import { createFeature } from "@webiny/feature/api";
import { MenuSettingsValidator } from "./MenuSettingsValidator.js";

export const MenuSettingsValidatorFeature = createFeature({
    name: "NavigationMenus/MenuSettingsValidator",
    register(container) {
        container.register(MenuSettingsValidator);
    }
});
