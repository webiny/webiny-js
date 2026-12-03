import React from "react";
import { Api } from "@webiny/project-extensions";
import { FeatureFlag } from "@webiny/project";

/**
 * Website Builder node types and page events for navigation menus. Rendered only when the
 * navigation menus feature flag is on.
 */
export const NavigationMenusWb = () => {
    return (
        <FeatureFlag.CanUseNavigationMenus>
            {/* Api extensions */}
            <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />
        </FeatureFlag.CanUseNavigationMenus>
    );
};
