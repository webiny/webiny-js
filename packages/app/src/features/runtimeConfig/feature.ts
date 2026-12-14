import { RuntimeConfig } from "./abstractions.js";
import { DefaultRuntimeConfig } from "./RuntimeConfig.js";
import { readRuntimeConfig } from "./readRuntimeConfig.js";
import { createFeature } from "~/shared/di/createFeature.js";

export const RuntimeConfigFeature = createFeature({
    name: "RuntimeConfig",
    register(container, values: RuntimeConfig.Values = readRuntimeConfig()) {
        container.registerInstance(RuntimeConfig, new DefaultRuntimeConfig(values));
    },
    resolve(container) {
        return container.resolve(RuntimeConfig);
    }
});
