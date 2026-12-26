import { createFeature } from "@webiny/feature/api";
import { ListReviewsAcrossAppsUseCase } from "./ListReviewsAcrossAppsUseCase.js";

export const ListReviewsAcrossAppsFeature = createFeature({
    name: "Workflows/ListReviewsAcrossApps",
    register(container) {
        container.register(ListReviewsAcrossAppsUseCase);
    }
});
