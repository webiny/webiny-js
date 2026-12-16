import { createPermissionsFeature } from "@webiny/app-admin/exports/admin/security.js";
import { NAVIGATION_MENU_PERMISSIONS_SCHEMA } from "~/admin/permissions.js";
import { NavigationMenuPermissions } from "./abstractions.js";

export const NavigationMenuPermissionsFeature = createPermissionsFeature(
    NAVIGATION_MENU_PERMISSIONS_SCHEMA,
    NavigationMenuPermissions
);
