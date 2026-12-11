import React from "react";
import { useRoute } from "@webiny/app/exports/admin/router.js";
import { NavigationSettingsView } from "./presentation/NavigationSettings/components/NavigationSettingsView.js";
import { Routes } from "./routes.js";

/** The settings route's scope param; the view selects that scope after the load (A21). */
export const NavigationSettingsRoute = () => {
    const { route } = useRoute(Routes.Settings);
    return <NavigationSettingsView scope={route.params.scope ?? null} />;
};
