import { createFeature } from "@webiny/feature/api";
import { ListNavigationModelsRepository } from "./ListNavigationModelsRepository.js";
import { ListNavigationModelsUseCase } from "./ListNavigationModelsUseCase.js";

export const ListNavigationModelsFeature = createFeature({
    name: "NavigationMenusCms/ListNavigationModels",
    register(container) {
        container.register(ListNavigationModelsRepository).inSingletonScope();
        container.register(ListNavigationModelsUseCase).inSingletonScope();
    }
});
