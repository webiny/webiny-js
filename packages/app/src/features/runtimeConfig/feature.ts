import { RuntimeConfig } from "./abstractions.js";
import { createFeature } from "~/shared/di/createFeature.js";

/*
    Registers the values the app loaded from `config.json` before it built its container. They
    exist only here: nothing else holds them, and code reaches them by injecting `RuntimeConfig`.
*/
export const RuntimeConfigFeature = createFeature({
    name: "RuntimeConfig",
    register(container, runtimeConfig: RuntimeConfig.Interface) {
        container.registerInstance(RuntimeConfig, runtimeConfig);
    },
    resolve(container) {
        return container.resolve(RuntimeConfig);
    }
});
