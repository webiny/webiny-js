import { createPermissionsAbstraction } from "@webiny/app-admin/exports/admin/security.js";
import type { Permissions } from "@webiny/app-admin/exports/admin/security.js";
import { NAVIGATION_MENU_PERMISSIONS_SCHEMA } from "~/admin/permissions.js";

export const NavigationMenuPermissions = createPermissionsAbstraction(
    NAVIGATION_MENU_PERMISSIONS_SCHEMA
);

export namespace NavigationMenuPermissions {
    export type Interface = Permissions<typeof NAVIGATION_MENU_PERMISSIONS_SCHEMA>;
}
