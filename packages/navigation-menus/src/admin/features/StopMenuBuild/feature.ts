import { createFeature } from "@webiny/feature/admin";
import { StopMenuBuildUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { StopMenuBuildUseCase } from "./StopMenuBuildUseCase.js";
import { StopMenuBuildRepository } from "./StopMenuBuildRepository.js";
import { StopMenuBuildGateway } from "./StopMenuBuildGateway.js";

export const StopMenuBuildFeature = createFeature({
    name: "NavigationMenus/StopMenuBuild",
    register(container) {
        container.register(StopMenuBuildUseCase);
        container.register(StopMenuBuildRepository).inSingletonScope();
        container.register(StopMenuBuildGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
