import { createFeature } from "@webiny/feature/api";
import { GetNavigationModelRepository } from "./GetNavigationModelRepository.js";
import { GetNavigationModelUseCase } from "./GetNavigationModelUseCase.js";

export const GetNavigationModelFeature = createFeature({
    name: "NavigationMenusCms/GetNavigationModel",
    register(container) {
        container.register(GetNavigationModelRepository);
        container.register(GetNavigationModelUseCase);
    }
});
