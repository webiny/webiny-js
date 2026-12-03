import { createFeature } from "@webiny/feature/api";
import { SettingsFieldRegistry } from "./SettingsFieldRegistry.js";

export const SettingsFieldRegistryFeature = createFeature({
    name: "SettingsFieldRegistry",
    register(container) {
        container.register(SettingsFieldRegistry).inSingletonScope();
    }
});
