import { createFeature } from "@webiny/feature/api";
import { GetMyPublishingOverridesUseCase } from "./GetMyPublishingOverridesUseCase.js";

export const GetMyPublishingOverridesFeature = createFeature({
    name: "Workflows/GetMyPublishingOverrides",
    register(container) {
        container.register(GetMyPublishingOverridesUseCase);
    }
});
