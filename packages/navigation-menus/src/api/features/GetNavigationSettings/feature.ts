import { createFeature } from "@webiny/feature/api";
import { GetNavigationSettingsRepository } from "./GetNavigationSettingsRepository.js";
import { GetNavigationSettingsUseCase } from "./GetNavigationSettingsUseCase.js";

export const GetNavigationSettingsFeature = createFeature({
    name: "NavigationMenus/GetNavigationSettings",
    register(container) {
        container.register(GetNavigationSettingsUseCase);
        container.register(GetNavigationSettingsRepository).inSingletonScope();
    }
});
