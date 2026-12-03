import { createFeature } from "@webiny/feature/api";
import { GetMenuEffectiveSettingsUseCase } from "./GetMenuEffectiveSettingsUseCase.js";

export const GetMenuEffectiveSettingsFeature = createFeature({
    name: "NavigationMenus/GetMenuEffectiveSettings",
    register(container) {
        container.register(GetMenuEffectiveSettingsUseCase);
    }
});
