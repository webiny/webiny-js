import type { ActivitySummaryConfig } from "./abstractions.js";

export const DEFAULT_ACTIVITY_SUMMARY_CONFIG: ActivitySummaryConfig.Interface = {
    enabled: true,
    maxPaths: 30,
    freeTextMinLength: 200,
    minFreeTextPaths: 2,
    singleFreeTextMinPaths: 4,
    // DynamoDB's item limit is 400 KB including CMS meta, and nothing else checks it: deliberate headroom.
    maxValueBytes: 100 * 1024,
    debounceWindowMs: 60 * 1000,
    dispatchDelaySeconds: 60,
    quotedValueMaxLength: 60,
    maxNamedFields: 3,
    pendingGraceMs: 5 * 60 * 1000,
    sweepThresholdMs: 60 * 60 * 1000
};
