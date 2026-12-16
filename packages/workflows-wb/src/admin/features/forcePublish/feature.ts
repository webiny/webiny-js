import { createFeature } from "@webiny/feature/admin";
import { WbForcePublishApp } from "./WbForcePublishApp.js";

export const WbForcePublishFeature = createFeature({
    name: "WebsiteBuilderWorkflows/ForcePublish",
    register(container) {
        container.register(WbForcePublishApp).inSingletonScope();
    }
});
