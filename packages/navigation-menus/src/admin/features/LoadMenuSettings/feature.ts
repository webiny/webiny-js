import { createFeature } from "@webiny/feature/admin";
import { LoadMenuSettingsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { LoadMenuSettingsUseCase } from "./LoadMenuSettingsUseCase.js";
import { LoadMenuSettingsRepository } from "./LoadMenuSettingsRepository.js";
import { LoadMenuSettingsGateway } from "./LoadMenuSettingsGateway.js";

export const LoadMenuSettingsFeature = createFeature({
    name: "NavigationMenus/LoadMenuSettings",
    register(container) {
        container.register(LoadMenuSettingsUseCase);
        container.register(LoadMenuSettingsRepository).inSingletonScope();
        container.register(LoadMenuSettingsGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
