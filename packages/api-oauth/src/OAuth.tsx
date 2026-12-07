import React from "react";
import { ApiExtension } from "@webiny/project/extensions/index.js";
import { FeatureFlag } from "@webiny/project";

/**
 * Webiny as an OAuth 2.1 authorization server, so `webinyctl login` works against the project.
 * Every project gets it. A project turns it off in its feature flags,
 * `<Project.FeatureFlags features={{ oauth: false }} />`, which keeps it out of the API build.
 */
export const OAuth = () => {
    return (
        <FeatureFlag.CanUseOAuth>
            <ApiExtension src={import.meta.dirname + "/Extension.js"} />
        </FeatureFlag.CanUseOAuth>
    );
};
