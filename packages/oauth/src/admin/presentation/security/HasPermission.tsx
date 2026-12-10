import { createHasPermission } from "@webiny/app-admin/exports/admin/security.js";
import { OAuthPermissions } from "~/admin/features/permissions/abstractions.js";
import { OAUTH_PERMISSIONS_SCHEMA } from "~/admin/permissions.js";

export const HasPermission = createHasPermission<typeof OAUTH_PERMISSIONS_SCHEMA>(OAuthPermissions);
