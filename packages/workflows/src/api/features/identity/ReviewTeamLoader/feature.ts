import { createFeature } from "@webiny/feature/api";
import { ReviewTeamLoader } from "./ReviewTeamLoader.js";

export const ReviewTeamLoaderFeature = createFeature({
    name: "Workflows/ReviewTeamLoader",
    register(container) {
        container.register(ReviewTeamLoader).inContainerScope();
    }
});
