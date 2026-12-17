import { ProjectId } from "./ProjectId.js";
import { Telemetry } from "./Telemetry.js";
import { FeatureFlags } from "./FeatureFlags.js";
import { BugReporter } from "./BugReporter.js";

/*
 * The `Project` namespace members every hosting type ships. Each hosting package spreads this into
 * its own `Project` namespace and adds what only it supports, so a new member lands in all of them.
 */
export const ProjectNamespace = {
    Id: ProjectId,
    Telemetry,
    FeatureFlags,
    BugReporter
};
