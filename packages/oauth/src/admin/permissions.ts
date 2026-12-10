import { createPermissionSchema } from "@webiny/app-admin";

/** Who may see and revoke the connections covering their tenant. Matches the API's schema. */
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
