import React from "react";
import { Admin, Api } from "@webiny/project-extensions";
import { FeatureFlag } from "@webiny/project";

/**
 * Headless CMS node types and entry events for navigation menus. Rendered only when the
 * navigation menus feature flag is on.
 */
export const NavigationMenusCms = () => {
    return (
        <FeatureFlag.CanUseNavigationMenus>
            {/* Api extensions */}
            <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />

            {/* Admin extensions */}
            <Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />
        </FeatureFlag.CanUseNavigationMenus>
    );
};
