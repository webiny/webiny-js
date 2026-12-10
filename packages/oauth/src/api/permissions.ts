import { createPermissionSchema } from "@webiny/api-core/exports/api/security.js";

/**
 * Who may see and revoke the connections (OAuth grants) covering their tenant, in Settings. Every
 * user can always see and revoke their own, on the Connected apps page.
 */
export const OAUTH_PERMISSIONS_SCHEMA = createPermissionSchema({
    prefix: "oauth",
    fullAccess: true,
    entities: [
        {
            id: "connection",
            permission: "oauth.connection",
            scopes: ["full"],
            actions: [{ name: "rwd" }]
        }
    ]
});
