import React from "react";
import { Api } from "@webiny/project-extensions";
import { Admin } from "@webiny/project-extensions";

// Always on: no feature flag and no license check.
export const NavigationMenus = () => {
    return (
        <>
            <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />

            <Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />
        </>
    );
};
