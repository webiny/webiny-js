import { createFeature } from "@webiny/feature/admin";
import { ListReviewsAcrossAppsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListReviewsAcrossAppsUseCase } from "./ListReviewsAcrossAppsUseCase.js";

export const ListReviewsAcrossAppsFeature = createFeature({
    name: "Workflows/ListReviewsAcrossApps",
    register(container) {
        container.register(ListReviewsAcrossAppsUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
