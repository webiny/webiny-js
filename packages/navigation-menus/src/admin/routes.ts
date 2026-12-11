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
            revision: zod.string().optional(),
            // Opens a drawer once after the first load, then leaves the route (7d Decision 9).
            drawer: zod.enum(["settings"]).optional()
        })
    }),
    Settings: new Route({
        name: "NavigationMenus/Settings",
        path: "/navigation/settings",
        params: zod => ({
            // The scope selected after the load ("global" or "language:<code>"); site-wide without it.
            scope: zod.string().optional()
        })
    })
};
