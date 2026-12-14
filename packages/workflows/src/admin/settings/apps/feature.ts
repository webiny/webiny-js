import { createFeature } from "@webiny/feature/admin";
import { ForcePublishApp } from "./abstractions.js";

/*
 * Exposes every app registered under `ForcePublishApp` to the role and API key editor. The apps
 * register themselves, so there is nothing to register here.
 */
export const ForcePublishAppsFeature = createFeature({
    name: "Workflows/ForcePublishApps",
    register() {},
    resolve(container) {
        return {
            apps: container.resolveAll(ForcePublishApp)
        };
    }
});
