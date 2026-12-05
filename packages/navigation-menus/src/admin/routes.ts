import { Route } from "@webiny/app/exports/admin/router.js";

export const Routes = {
    List: new Route({
        name: "NavigationMenus/List",
        path: "/navigation/menus"
    }),
    Editor: new Route({
        name: "NavigationMenus/Editor",
        path: "/navigation/menus/editor",
        params: zod => ({
            menuId: zod.string(),
            language: zod.string().optional(),
            // An older revision opens read-only (Decision 11); without it the editor shows the latest.
            revision: zod.string().optional()
        })
    }),
    Settings: new Route({
        name: "NavigationMenus/Settings",
        path: "/navigation/settings"
    })
};
