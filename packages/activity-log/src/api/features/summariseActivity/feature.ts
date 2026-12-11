import { createFeature } from "@webiny/feature/api";
import { ActivityLogSummaryCapability } from "./ActivityLogSummaryCapability.js";
import { CapabilityModelAvailability } from "./CapabilityModelAvailability.js";
import { DEFAULT_ACTIVITY_SUMMARY_CONFIG } from "./DefaultActivitySummaryConfig.js";
import { SummariseActivityTask } from "./SummariseActivityTask.js";
import { SummaryDispatcher } from "./SummaryDispatcher.js";
import { SweepStaleSummaryValuesTask } from "./SweepStaleSummaryValuesTask.js";
import { ActivitySummaryConfig } from "./abstractions.js";

/**
 * Summaries of entry saves: routed inside the write, written by a background job, and swept when
 * a job never ran.
 *
 * Registered whether or not a model is configured. Availability is asked at save time, and a save
 * without one is described mechanically with the reason recorded, so a project without AI is
 * diagnosable rather than silent. The capability registers either way, as AI Power-Ups' own
 * capabilities do; nothing reads it unless AI Power-Ups is registered.
 */
export const SummariseActivityFeature = createFeature({
    name: "ActivityLog/SummariseActivity",
    register(container) {
        container.registerInstance(ActivitySummaryConfig, DEFAULT_ACTIVITY_SUMMARY_CONFIG);
        container.register(ActivityLogSummaryCapability);
        container.register(CapabilityModelAvailability).inSingletonScope();
        container.register(SummaryDispatcher).inSingletonScope();
        container.register(SummariseActivityTask);
        container.register(SweepStaleSummaryValuesTask);
    }
});
