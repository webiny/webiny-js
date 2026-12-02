import React from "react";
import { Api } from "@webiny/project-extensions";
import { FeatureFlag } from "@webiny/project";

/**
 * Project-level navigation menus extension. With `navigationMenus: false` in the project's feature
 * flags, the extension is not rendered, so the navigation menus code never makes it into the API build.
 */
export const NavigationMenus = () => {
    return (
        <FeatureFlag.CanUseNavigationMenus>
            {/* Api extensions */}
            <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />
        </FeatureFlag.CanUseNavigationMenus>
    );
};
