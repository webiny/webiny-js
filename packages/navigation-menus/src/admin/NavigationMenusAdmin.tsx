import React from "react";
import { AdminConfig } from "@webiny/app-admin/exports/admin.js";
import { RegisterFeature } from "@webiny/app-admin/exports/admin.js";
import { ReactComponent as NavigationIcon } from "@webiny/icons/navigation.svg";
import { NavigationMenuPermissionsFeature } from "./features/NavigationMenuPermissions/index.js";
import { NAVIGATION_MENU_PERMISSIONS_SCHEMA } from "~/admin/permissions.js";

const { Security } = AdminConfig;

export const NavigationMenusAdmin = () => {
    return (
        <>
            <RegisterFeature feature={NavigationMenuPermissionsFeature} />
            <AdminConfig>
                <Security.Permissions
                    name="navigationMenus"
                    title="Navigation menus"
                    description="Manage navigation menu permissions."
                    icon={<NavigationIcon />}
                    schema={NAVIGATION_MENU_PERMISSIONS_SCHEMA}
                />
            </AdminConfig>
        </>
    );
};
