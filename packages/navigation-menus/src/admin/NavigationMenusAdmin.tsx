import React from "react";
import { AdminConfig, RegisterFeature } from "@webiny/app-admin/exports/admin.js";
import { ReactComponent as NavigationIcon } from "@webiny/icons/account_tree.svg";
import { NavigationMenuPermissionsFeature } from "./features/NavigationMenuPermissions/index.js";
import { ListMenuSummariesFeature } from "./features/ListMenuSummaries/index.js";
import { DeleteMenuFeature } from "./features/DeleteMenu/index.js";
import { CreateMenuFeature } from "./features/CreateMenu/index.js";
import { CheckMenuSlugFeature } from "./features/CheckMenuSlug/index.js";
import { MenuListPresenterFeature } from "./presentation/MenuList/index.js";
import { NewMenuPresenterFeature } from "./presentation/NewMenu/index.js";
import { NAVIGATION_MENU_PERMISSIONS_SCHEMA } from "~/admin/permissions.js";
import { CoreNodeTypes } from "./nodeTypes/CoreNodeTypes.js";
import { NavigationMenusRoutes } from "./NavigationMenusRoutes.js";

const { Security } = AdminConfig;

export const NavigationMenusAdmin = () => {
    return (
        <>
            <RegisterFeature feature={NavigationMenuPermissionsFeature} />
            <RegisterFeature feature={ListMenuSummariesFeature} />
            <RegisterFeature feature={DeleteMenuFeature} />
            <RegisterFeature feature={CreateMenuFeature} />
            <RegisterFeature feature={CheckMenuSlugFeature} />
            <RegisterFeature feature={MenuListPresenterFeature} />
            <RegisterFeature feature={NewMenuPresenterFeature} />
            <AdminConfig>
                <Security.Permissions
                    name="navigationMenus"
                    title="Navigation menus"
                    description="Manage navigation menu permissions."
                    icon={<NavigationIcon />}
                    schema={NAVIGATION_MENU_PERMISSIONS_SCHEMA}
                />
            </AdminConfig>
            <CoreNodeTypes />
            <NavigationMenusRoutes />
        </>
    );
};
