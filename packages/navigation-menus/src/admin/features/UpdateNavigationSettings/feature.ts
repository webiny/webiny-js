import { createFeature } from "@webiny/feature/admin";
import { UpdateNavigationSettingsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { UpdateNavigationSettingsUseCase } from "./UpdateNavigationSettingsUseCase.js";
import { UpdateNavigationSettingsRepository } from "./UpdateNavigationSettingsRepository.js";
import { UpdateNavigationSettingsGateway } from "./UpdateNavigationSettingsGateway.js";

export const UpdateNavigationSettingsFeature = createFeature({
    name: "NavigationMenus/UpdateNavigationSettings",
    register(container) {
        container.register(UpdateNavigationSettingsUseCase);
        container.register(UpdateNavigationSettingsRepository).inSingletonScope();
        container.register(UpdateNavigationSettingsGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
