import { ProjectId } from "./ProjectId.js";
import { Telemetry } from "./Telemetry.js";
import { FeatureFlags } from "./FeatureFlags.js";
import { BugReporter } from "./BugReporter.js";

// Every `Project` namespace spreads this, so a new shared member lands in all of them.
export const ProjectNamespace = {
    Id: ProjectId,
    Telemetry,
    FeatureFlags,
    BugReporter
};
