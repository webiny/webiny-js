import { createHasPermission } from "@webiny/app-admin/exports/admin/security.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { NAVIGATION_MENU_PERMISSIONS_SCHEMA } from "~/admin/permissions.js";

export const HasPermission =
    createHasPermission<typeof NAVIGATION_MENU_PERMISSIONS_SCHEMA>(NavigationMenuPermissions);
