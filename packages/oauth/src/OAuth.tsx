import React from "react";
import { ApiExtension } from "@webiny/project/extensions/index.js";
import { AdminExtension } from "@webiny/project/extensions/index.js";
import { FeatureFlag } from "@webiny/project";

/**
 * Webiny as an OAuth 2.1 authorization server, so `webinyctl login` works against the project:
 * the API issues the tokens, and Admin is where the person signs in and allows the login.
 * Every project gets it. A project turns it off in its feature flags,
 * `<Project.FeatureFlags features={{ oauth: false }} />`, which keeps it out of both builds.
 */
export const OAuth = () => {
    return (
        <FeatureFlag.CanUseOAuth>
            <ApiExtension src={import.meta.dirname + "/api/Extension.js"} />
            <AdminExtension src={import.meta.dirname + "/admin/Extension.js"} />
        </FeatureFlag.CanUseOAuth>
    );
};
