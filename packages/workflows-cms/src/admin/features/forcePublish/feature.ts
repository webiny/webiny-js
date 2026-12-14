import { createFeature } from "@webiny/feature/admin";
import { CmsForcePublishApp } from "./CmsForcePublishApp.js";
import { CmsForcePublishTargetsPresenterFeature } from "./targetsFeature.js";

/*
 * Registers the CMS under the shared `ForcePublishApp` token (the force publish permission lists it
 * next to every other app), with the presenter of its model picker.
 */
export const CmsForcePublishFeature = createFeature({
    name: "CmsWorkflows/ForcePublish",
    register(container) {
        CmsForcePublishTargetsPresenterFeature.register(container);
        container.register(CmsForcePublishApp).inSingletonScope();
    }
});
