import { createFeature } from "@webiny/feature/admin";
import { RebuildAllMenusUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { RebuildAllMenusUseCase } from "./RebuildAllMenusUseCase.js";
import { RebuildAllMenusRepository } from "./RebuildAllMenusRepository.js";
import { RebuildAllMenusGateway } from "./RebuildAllMenusGateway.js";

export const RebuildAllMenusFeature = createFeature({
    name: "NavigationMenus/RebuildAllMenus",
    register(container) {
        container.register(RebuildAllMenusUseCase);
        container.register(RebuildAllMenusRepository).inSingletonScope();
        container.register(RebuildAllMenusGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
