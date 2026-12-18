import { createPermissionsAbstraction } from "@webiny/app-admin/exports/admin/security.js";
import type { Permissions } from "@webiny/app-admin/exports/admin/security.js";
import { OAUTH_PERMISSIONS_SCHEMA } from "~/admin/permissions.js";

export const OAuthPermissions = createPermissionsAbstraction(OAUTH_PERMISSIONS_SCHEMA);

export namespace OAuthPermissions {
    export type Interface = Permissions<typeof OAUTH_PERMISSIONS_SCHEMA>;
}
