import { createFeature } from "@webiny/feature/api";
import { SettingsCascade } from "./SettingsCascade.js";

export const SettingsCascadeFeature = createFeature({
    name: "SettingsCascade",
    register(container) {
        container.register(SettingsCascade).inSingletonScope();
    }
});
