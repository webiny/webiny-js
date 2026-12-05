import React from "react";
import { Api } from "@webiny/project-extensions";
import { Admin } from "@webiny/project-extensions";
import { FeatureFlag } from "@webiny/project";

/**
 * Project-level navigation menus extension. On by default: when the project's feature flags set
 * `navigationMenus: false`, the extension is not rendered, so the navigation menus code never makes
 * it into the API or Admin build.
 */
export const NavigationMenus = () => {
    return (
        <FeatureFlag.CanUseNavigationMenus>
            {/* Api extensions */}
            <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />

            {/* Admin extensions */}
            <Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />
        </FeatureFlag.CanUseNavigationMenus>
    );
};
