import { createFeature } from "@webiny/feature/admin";
import { ReviewGateway } from "~/admin/review/gateway/ReviewGateway.js";
import { ReviewRepository } from "./ReviewRepository.js";

export const ReviewRepositoryFeature = createFeature({
    name: "Workflows/ReviewRepository",
    register(container) {
        container.register(ReviewGateway).inSingletonScope();
        container.register(ReviewRepository).inSingletonScope();
    }
});
