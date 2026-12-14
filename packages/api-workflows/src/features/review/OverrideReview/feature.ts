import { createFeature } from "@webiny/feature/api";
import { OverrideReviewUseCase } from "./OverrideReviewUseCase.js";

export const OverrideReviewFeature = createFeature({
    name: "Workflows/OverrideReview",
    register(container) {
        container.register(OverrideReviewUseCase);
    }
});
