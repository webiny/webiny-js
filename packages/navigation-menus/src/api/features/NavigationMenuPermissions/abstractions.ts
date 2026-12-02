import { createPermissionsAbstraction } from "@webiny/api-core/features/security/permissions/index.js";
import type { Permissions } from "@webiny/api-core/features/security/permissions/index.js";
import { NAVIGATION_MENU_PERMISSIONS_SCHEMA } from "~/api/permissions.js";

export const NavigationMenuPermissions = createPermissionsAbstraction(
    NAVIGATION_MENU_PERMISSIONS_SCHEMA
);

export namespace NavigationMenuPermissions {
    export type Interface = Permissions<typeof NAVIGATION_MENU_PERMISSIONS_SCHEMA>;
}
