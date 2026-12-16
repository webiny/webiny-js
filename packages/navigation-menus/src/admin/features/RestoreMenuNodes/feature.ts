import { createFeature } from "@webiny/feature/admin";
import { RestoreMenuNodesUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { RestoreMenuNodesUseCase } from "./RestoreMenuNodesUseCase.js";
import { RestoreMenuNodesRepository } from "./RestoreMenuNodesRepository.js";
import { RestoreMenuNodesGateway } from "./RestoreMenuNodesGateway.js";

export const RestoreMenuNodesFeature = createFeature({
    name: "NavigationMenus/RestoreMenuNodes",
    register(container) {
        container.register(RestoreMenuNodesUseCase);
        container.register(RestoreMenuNodesRepository).inSingletonScope();
        container.register(RestoreMenuNodesGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
