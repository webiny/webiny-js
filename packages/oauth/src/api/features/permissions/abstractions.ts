import { createPermissionsAbstraction } from "@webiny/api-core/features/security/permissions/index.js";
import type { Permissions } from "@webiny/api-core/features/security/permissions/index.js";
import { OAUTH_PERMISSIONS_SCHEMA } from "~/api/permissions.js";

export const OAuthPermissions = createPermissionsAbstraction(OAUTH_PERMISSIONS_SCHEMA);

export namespace OAuthPermissions {
    export type Interface = Permissions<typeof OAUTH_PERMISSIONS_SCHEMA>;
}
