import React from "react";
import { Api } from "@webiny/project-extensions";
import { Admin } from "@webiny/project-extensions";

/*
 * The activity log of Headless CMS entries. Every project gets it through `DefaultExtensions`. Both
 * halves are always in the build and switch themselves on at runtime, with the licence and the
 * project's `collaboration.activityLog` feature flag, the same way comments do.
 */
export const ActivityLog = () => {
    return (
        <>
            {/* Api extensions */}
            <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />

            {/* Admin extensions */}
            <Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />
        </>
    );
};
