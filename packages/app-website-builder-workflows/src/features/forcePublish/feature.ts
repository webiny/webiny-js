import { createFeature } from "@webiny/feature/admin";
import { WbForcePublishApp } from "./WbForcePublishApp.js";

/*
 * Registers the Website Builder under the shared `ForcePublishApp` token, so the Force publish
 * settings offer it. Nothing to resolve.
 */
export const WbForcePublishFeature = createFeature({
    name: "WebsiteBuilderWorkflows/ForcePublish",
    register(container) {
        container.register(WbForcePublishApp).inSingletonScope();
    }
});
