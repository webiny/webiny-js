import React from "react";
import { Admin, Api } from "@webiny/project-extensions";

/**
 * Website Builder node types and page events for navigation menus.
 */
export const NavigationMenusWb = () => {
    return (
        <>
            {/* Api extensions */}
            <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />

            {/* Admin extensions */}
            <Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />
        </>
    );
};
