import { createPermissionsFeature } from "@webiny/app-admin/exports/admin/security.js";
import { OAUTH_PERMISSIONS_SCHEMA } from "~/admin/permissions.js";
import { OAuthPermissions } from "./abstractions.js";

export const OAuthPermissionsFeature = createPermissionsFeature(
    OAUTH_PERMISSIONS_SCHEMA,
    OAuthPermissions
);
