import { createFeature } from "@webiny/feature/api";
import { SettingsValidator } from "./SettingsValidator.js";

export const SettingsValidatorFeature = createFeature({
    name: "SettingsValidator",
    register(container) {
        container.register(SettingsValidator);
    }
});
