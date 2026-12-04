import type { WorkflowPublishingOverride } from "~/domain/settings/types.js";

/** Matches every target of the override's app. */
export const ALL_TARGETS = "*";

/**
 * Whether the override covers a namespace (`<app>.<target>`, for example `cms.article`). The app
 * must match whole, so `cm` never matches `cms.article`.
 */
export const matchesPublishingOverride = (
    override: WorkflowPublishingOverride,
    namespace: string
): boolean => {
    const prefix = `${override.app}.`;
    if (!namespace.startsWith(prefix)) {
        return false;
    }
    const target = namespace.slice(prefix.length);
    return override.targets.includes(ALL_TARGETS) || override.targets.includes(target);
};
