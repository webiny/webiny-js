import { createPermissionSchema } from "@webiny/app-admin/exports/admin/security.js";

export const NAVIGATION_MENU_PERMISSIONS_SCHEMA = createPermissionSchema({
    prefix: "navigationMenus",
    fullAccess: true,
    entities: [
        {
            id: "menu",
            title: "Menus",
            permission: "navigationMenus.menu",
            scopes: ["full"],
            actions: [{ name: "rwd" }, { name: "pw" }]
        },
        {
            id: "settings",
            title: "Settings",
            permission: "navigationMenus.settings",
            scopes: ["full"],
            actions: [{ name: "rwd" }]
        }
    ]
});
