import type { PublishingOverride } from "./PublishingOverride.js";

const ALL_TARGETS = "*";

/*
 * Whether an override covers a namespace (`<app>.<target>`, for example `cms.article`). The same
 * rule as the API's: the app matches whole, targets compare exactly, `["*"]` covers the app. Pure.
 */
export const matchesPublishingOverride = (
    override: PublishingOverride,
    namespace: string
): boolean => {
    const prefix = `${override.app}.`;
    if (!namespace.startsWith(prefix)) {
        return false;
    }
    const target = namespace.slice(prefix.length);
    return override.targets.includes(ALL_TARGETS) || override.targets.includes(target);
};
