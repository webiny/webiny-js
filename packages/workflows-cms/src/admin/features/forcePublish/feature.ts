import { createFeature } from "@webiny/feature/admin";
import { CmsForcePublishApp } from "./CmsForcePublishApp.js";
import { CmsForcePublishTargetsPresenterFeature } from "./targetsFeature.js";

export const CmsForcePublishFeature = createFeature({
    name: "CmsWorkflows/ForcePublish",
    register(container) {
        CmsForcePublishTargetsPresenterFeature.register(container);
        container.register(CmsForcePublishApp).inSingletonScope();
    }
});
