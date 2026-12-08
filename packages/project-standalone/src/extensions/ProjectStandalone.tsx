import React from "react";
import { AdminAfterBuild } from "@webiny/project/extensions/index.js";
import { AdminBeforeBuild } from "@webiny/project/extensions/index.js";
import { AdminBeforeWatch } from "@webiny/project/extensions/index.js";
import { ExtensionDefinitions } from "@webiny/project/extensions/index.js";
import { Project } from "@webiny/project/extensions/index.js";
import { createPathResolver } from "@webiny/project";

const p = createPathResolver(import.meta.dirname);

/**
 * Standalone hosting-type counterpart to project-aws's `<ProjectAws />`: renders the hosting-agnostic
 * `<Project />` (build/watch hooks) and registers the built-in extension definitions so the config
 * hydrator can resolve built-in extension types (Project/EnvVar, Admin/ApiUrl, hooks, ...). There is
 * no Pulumi, stack output, or deploy command here, so none of the AWS-only pieces apply.
 */
export const ProjectStandalone = () => {
    return (
        <>
            <Project />
            <AdminBeforeBuild src={p("ProjectStandalone/SetAdminEnvBeforeBuild.js")} />
            <AdminBeforeWatch src={p("ProjectStandalone/SetAdminEnvBeforeWatch.js")} />
            <AdminAfterBuild src={p("ProjectStandalone/TelemetryNoLongerNewUser.js")} />
            <ExtensionDefinitions src={p("definitions.js")} />
        </>
    );
};
