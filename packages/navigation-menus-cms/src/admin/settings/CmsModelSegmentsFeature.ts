import { createFeature } from "@webiny/feature/admin";
import { CmsModelSegments } from "./CmsModelSegments.js";

export const CmsModelSegmentsFeature = createFeature({
    name: "NavigationMenusCms/ModelSegments",
    register(container) {
        container.register(CmsModelSegments);
    }
});
