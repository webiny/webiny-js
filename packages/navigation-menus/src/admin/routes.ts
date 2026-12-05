import { Route } from "@webiny/app-admin";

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
            language: zod.string().optional()
        })
    }),
    Settings: new Route({
        name: "NavigationMenus/Settings",
        path: "/navigation/settings"
    })
};
