import { createPermissionsFeature } from "@webiny/api-core/features/security/permissions/index.js";
import { NAVIGATION_MENU_PERMISSIONS_SCHEMA } from "~/api/permissions.js";
import { NavigationMenuPermissions } from "./abstractions.js";

export const NavigationMenuPermissionsFeature = createPermissionsFeature(
    NAVIGATION_MENU_PERMISSIONS_SCHEMA,
    NavigationMenuPermissions
);
