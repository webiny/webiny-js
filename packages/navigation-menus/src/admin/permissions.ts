import { createPermissionSchema } from "@webiny/app-admin/exports/admin/security.js";

export const NAVIGATION_MENU_PERMISSIONS_SCHEMA = createPermissionSchema({
    prefix: "navigationMenus",
    fullAccess: true,
    entities: [
        {
            id: "menu",
            permission: "navigationMenus.menu",
            scopes: ["full"],
            actions: [{ name: "rwd" }, { name: "pw" }]
        },
        {
            id: "settings",
            permission: "navigationMenus.settings",
            scopes: ["full"],
            actions: [{ name: "rwd" }]
        }
    ]
});
