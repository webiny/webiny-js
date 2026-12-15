import { createFeature } from "@webiny/feature/admin";
import { LoadNavigationSettingsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { LoadNavigationSettingsUseCase } from "./LoadNavigationSettingsUseCase.js";
import { LoadNavigationSettingsRepository } from "./LoadNavigationSettingsRepository.js";
import { LoadNavigationSettingsGateway } from "./LoadNavigationSettingsGateway.js";

export const LoadNavigationSettingsFeature = createFeature({
    name: "NavigationMenus/LoadNavigationSettings",
    register(container) {
        container.register(LoadNavigationSettingsUseCase);
        container.register(LoadNavigationSettingsRepository).inSingletonScope();
        container.register(LoadNavigationSettingsGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
