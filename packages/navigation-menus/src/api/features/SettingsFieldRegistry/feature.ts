import { createFeature } from "@webiny/feature/api";
import { SettingsFieldRegistry } from "./SettingsFieldRegistry.js";

export const SettingsFieldRegistryFeature = createFeature({
    name: "NavigationMenus/SettingsFieldRegistry",
    register(container) {
        container.register(SettingsFieldRegistry).inSingletonScope();
    }
});
