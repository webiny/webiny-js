import React from "react";
import { Admin } from "@webiny/project-extensions";
import { Api } from "@webiny/project-extensions";

/**
 * CMS node types and entry events for navigation menus.
 */
export const NavigationMenusCms = () => {
    return (
        <>
            {/* Api extensions */}
            <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />

            {/* Admin extensions */}
            <Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />
        </>
    );
};
