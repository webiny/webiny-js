import { createFeature } from "@webiny/feature/api";
import { ListReviewedModelsUseCase } from "./ListReviewedModelsUseCase.js";

export const ListReviewedModelsFeature = createFeature({
    name: "Workflows/ListReviewedModels",
    register(container) {
        container.register(ListReviewedModelsUseCase).inContainerScope();
    }
});
