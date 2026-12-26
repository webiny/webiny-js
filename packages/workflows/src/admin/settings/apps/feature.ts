import { createFeature } from "@webiny/feature/admin";
import { ForcePublishApp } from "./abstractions.js";

export const ForcePublishAppsFeature = createFeature({
    name: "Workflows/ForcePublishApps",
    register() {},
    resolve(container) {
        return {
            apps: container.resolveAll(ForcePublishApp)
        };
    }
});
