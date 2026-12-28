import React from "react";
import { Admin } from "@webiny/project-extensions";
import { Api } from "@webiny/project-extensions";

export const NavigationMenusCms = () => {
    return (
        <>
            <Api.Extension src={import.meta.dirname + "/api/Extension.js"} />

            <Admin.Extension src={import.meta.dirname + "/admin/Extension.js"} />
        </>
    );
};
