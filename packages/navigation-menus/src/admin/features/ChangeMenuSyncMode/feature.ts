import { createFeature } from "@webiny/feature/admin";
import { ChangeMenuSyncModeUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { ChangeMenuSyncModeUseCase } from "./ChangeMenuSyncModeUseCase.js";
import { ChangeMenuSyncModeRepository } from "./ChangeMenuSyncModeRepository.js";
import { ChangeMenuSyncModeGateway } from "./ChangeMenuSyncModeGateway.js";

export const ChangeMenuSyncModeFeature = createFeature({
    name: "NavigationMenus/ChangeMenuSyncMode",
    register(container) {
        container.register(ChangeMenuSyncModeUseCase);
        container.register(ChangeMenuSyncModeRepository).inSingletonScope();
        container.register(ChangeMenuSyncModeGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
