import { useFeature } from "~/shared/di/useFeature.js";
import type { RuntimeConfig } from "~/features/runtimeConfig/index.js";
import { RuntimeConfigFeature } from "~/features/runtimeConfig/feature.js";

/**
 * Returns the values from the admin's `config.json`, for use inside components and hooks.
 */
export function useRuntimeConfig(): RuntimeConfig.Interface {
    return useFeature(RuntimeConfigFeature);
}
