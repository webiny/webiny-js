import { RuntimeConfig } from "./abstractions.js";
import { DefaultRuntimeConfig } from "./RuntimeConfig.js";
import { createFeature } from "~/shared/di/createFeature.js";

export const RuntimeConfigFeature = createFeature({
    name: "RuntimeConfig",
    register(container, values?: RuntimeConfig.Values) {
        if (values) {
            const runtimeConfig = new DefaultRuntimeConfig(values);
            container.registerInstance(RuntimeConfig, runtimeConfig);
            return;
        }

        const runtimeConfig = DefaultRuntimeConfig.fromWindow();
        container.registerInstance(RuntimeConfig, runtimeConfig);
    },
    resolve(container) {
        return container.resolve(RuntimeConfig);
    }
});
