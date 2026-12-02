import { createFeature } from "@webiny/feature/api";
import { MenuTreeValidator } from "./MenuTreeValidator.js";

export const MenuTreeValidatorFeature = createFeature({
    name: "MenuTreeValidator",
    register(container) {
        container.register(MenuTreeValidator);
    }
});
