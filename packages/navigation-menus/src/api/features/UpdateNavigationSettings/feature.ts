import { createFeature } from "@webiny/feature/api";
import { UpdateNavigationSettingsUseCase } from "./UpdateNavigationSettingsUseCase.js";
import { UpdateNavigationSettingsRepository } from "./UpdateNavigationSettingsRepository.js";

export const UpdateNavigationSettingsFeature = createFeature({
    name: "NavigationMenus/UpdateNavigationSettings",
    register(container) {
        container.register(UpdateNavigationSettingsUseCase);
        container.register(UpdateNavigationSettingsRepository).inSingletonScope();
    }
});
